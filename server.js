import express from "express";
import cors from "cors";
import { MongoClient, ServerApiVersion } from 'mongodb';
import path from "path";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const __dirname = path.resolve();

const MONGODB_URI = process.env.MONGODB_URI_ATLAS || process.env.MONGODB_URI;
const DB_NAME = 'agritech_db';

if (!MONGODB_URI) {
  console.error("MONGODB_URI is not defined in environment variables");
  process.exit(1);
}

let client;
let db;

const MOCK_DB = {
  users: [],
  crops: [],
  scans: [],
  land_reports: [],
  reminders: [],
  posts: [],
  resources: [],
  listings: [],
  land_areas: []
};

class MockCollection {
  constructor(name) {
    this.name = name;
    if (!MOCK_DB[name]) {
      MOCK_DB[name] = [];
    }
    this.data = MOCK_DB[name];
  }

  async findOne(query) {
    return this.data.find(item => Object.keys(query).every(key => item[key] === query[key])) || null;
  }

  async insertOne(doc) {
    this.data.push(doc);
    return { insertedId: doc.id || Date.now() };
  }

  async updateOne(query, update) {
    const idx = this.data.findIndex(item => Object.keys(query).every(key => item[key] === query[key]));
    if (idx !== -1) {
      if (update.$set) {
        this.data[idx] = { ...this.data[idx], ...update.$set };
      }
      return { matchedCount: 1 };
    }
    return { matchedCount: 0 };
  }

  async deleteOne(query) {
    const idx = this.data.findIndex(item => Object.keys(query).every(key => item[key] === query[key]));
    if (idx !== -1) {
      this.data.splice(idx, 1);
      return { deletedCount: 1 };
    }
    return { deletedCount: 0 };
  }

  find(query) {
    const filtered = this.data.filter(item => Object.keys(query).every(key => item[key] === query[key]));
    return {
      toArray: async () => filtered,
      sort: (criteria) => {
        const sorted = [...filtered].sort((a, b) => {
          const key = Object.keys(criteria)[0];
          return criteria[key] === -1 ? b[key] - a[key] : a[key] - b[key];
        });
        return {
          toArray: async () => sorted
        };
      }
    };
  }
}

const connectDB = async () => {
  if (db && client) return;

  try {
    if (!client) {
      client = new MongoClient(MONGODB_URI, {
        serverApi: {
          version: ServerApiVersion.v1,
          strict: true,
          deprecationErrors: true,
        },
        connectTimeoutMS: 5000,
        serverSelectionTimeoutMS: 5000
      });
      await client.connect();
      console.log("Connected to MongoDB via Atlas");
    }
    db = client.db(DB_NAME);
    try {
      await db.collection('resources').createIndex({ location: '2dsphere' });
      await db.collection('listings').createIndex({ location: '2dsphere' });
      await db.collection('land_areas').createIndex({ userId: 1, createdAt: -1 });
      // Verify connectivity with a ping; if it fails, switch to offline mock
      try {
        await db.command({ ping: 1 });
      } catch (e) {
        console.error("MongoDB ping failed. Switching to OFFLINE MOCK MODE.");
        db = null;
      }
    } catch {}
  } catch (error) {
    console.error("Failed to connect to MongoDB (likely IP Blocked). Switching to OFFLINE MOCK MODE.");
    db = null; // Ensure db is null so getCollection uses Mock
  }
};

const getCollection = (collectionName) => {
  if (!db) {
    console.log(`[Offline Mode] Accessing collection: ${collectionName}`);
    return new MockCollection(collectionName);
  }
  return db.collection(collectionName);
};

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "dist")));

// Health check
app.get('/api/health', async (req, res) => {
  try {
    await connectDB();
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// API Routes
app.post('/api/users', async (req, res) => {
  try {
    await connectDB();
    const user = req.body;
    const collection = getCollection('users');
    const existingUser = await collection.findOne({ phone: user.phone });
    if (existingUser) {
      return res.status(400).send("User with this phone already exists");
    }
    await collection.insertOne(user);
    res.status(201).json(user);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.get('/api/users', async (req, res) => {
  try {
    await connectDB();
    const { phone } = req.query;
    const collection = getCollection('users');
    const user = await collection.findOne({ phone });
    if (!user) {
      return res.status(404).json(null);
    }
    res.json(user);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.put('/api/users/:id', async (req, res) => {
  try {
    await connectDB();
    const { id } = req.params;
    const user = req.body;
    const collection = getCollection('users');

    // Remove _id from update to avoid immutable field error
    const { _id, ...updateData } = user;

    const result = await collection.updateOne({ id }, { $set: updateData });
    if (result.matchedCount === 0) {
      return res.status(404).send("User not found");
    }
    res.json(user);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.get('/api/crops', async (req, res) => {
  try {
    await connectDB();
    const { userId } = req.query;
    const collection = getCollection('crops');
    const crops = await collection.find({ userId }).toArray();
    res.json(crops);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.post('/api/crops', async (req, res) => {
  try {
    await connectDB();
    const crop = req.body;
    const collection = getCollection('crops');
    await collection.insertOne(crop);
    res.status(201).json(crop);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.delete('/api/crops/:id', async (req, res) => {
  try {
    await connectDB();
    const { id } = req.params;
    const collection = getCollection('crops');
    const result = await collection.deleteOne({ id });
    if (result.deletedCount === 0) {
      return res.status(404).send('Crop not found');
    }
    res.sendStatus(204);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.get('/api/scans', async (req, res) => {
  try {
    await connectDB();
    const { userId } = req.query;
    const collection = getCollection('scans');
    const scans = await collection.find({ userId }).sort({ timestamp: -1 }).toArray();
    res.json(scans);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.post('/api/scans', async (req, res) => {
  try {
    await connectDB();
    const scan = req.body;
    const collection = getCollection('scans');
    await collection.insertOne(scan);
    res.status(201).json(scan);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.delete('/api/scans/:id', async (req, res) => {
  try {
    await connectDB();
    const { id } = req.params;
    const collection = getCollection('scans');
    const result = await collection.deleteOne({ id });
    if (result.deletedCount === 0) {
      return res.status(404).send('Scan not found');
    }
    res.sendStatus(204);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.get('/api/land-reports', async (req, res) => {
  try {
    await connectDB();
    const { userId } = req.query;
    const collection = getCollection('land_reports');
    const reports = await collection.find({ userId }).sort({ timestamp: -1 }).toArray();
    res.json(reports);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.post('/api/land-reports', async (req, res) => {
  try {
    await connectDB();
    const report = req.body;
    const collection = getCollection('land_reports');
    await collection.insertOne(report);
    res.status(201).json(report);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.get('/api/reminders', async (req, res) => {
  try {
    await connectDB();
    const { userId } = req.query;
    const collection = getCollection('reminders');
    const reminders = await collection.find({ userId }).sort({ createdAt: -1 }).toArray();
    res.json(reminders);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.post('/api/reminders', async (req, res) => {
  try {
    await connectDB();
    const reminder = req.body;
    const collection = getCollection('reminders');
    await collection.insertOne(reminder);
    res.status(201).json(reminder);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.put('/api/reminders/:id', async (req, res) => {
  try {
    await connectDB();
    const { id } = req.params;
    const reminder = req.body;
    const collection = getCollection('reminders');
    const result = await collection.updateOne({ id }, { $set: reminder });
    if (result.matchedCount === 0) {
      return res.status(404).send('Reminder not found');
    }
    res.json(reminder);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.delete('/api/reminders/:id', async (req, res) => {
  try {
    await connectDB();
    const { id } = req.params;
    const collection = getCollection('reminders');
    const result = await collection.deleteOne({ id });
    if (result.deletedCount === 0) {
      return res.status(404).send('Reminder not found');
    }
    res.sendStatus(204);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

// Posts API Routes
app.get('/api/posts', async (req, res) => {
  try {
    await connectDB();
    const collection = getCollection('posts');
    const posts = await collection.find({}).sort({ timestamp: -1 }).toArray();
    res.json(posts);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.post('/api/posts', async (req, res) => {
  try {
    await connectDB();
    const post = req.body;
    const collection = getCollection('posts');
    await collection.insertOne(post);
    res.status(201).json(post);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.put('/api/posts/:id', async (req, res) => {
  try {
    await connectDB();
    const { id } = req.params;
    const post = req.body;
    const collection = getCollection('posts');
    const result = await collection.updateOne({ id }, { $set: post });
    if (result.matchedCount === 0) {
      return res.status(404).send('Post not found');
    }
    res.json(post);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.delete('/api/posts/:id', async (req, res) => {
  try {
    await connectDB();
    const { id } = req.params;
    const collection = getCollection('posts');
    const result = await collection.deleteOne({ id });
    if (result.deletedCount === 0) {
      return res.status(404).send('Post not found');
    }
    res.sendStatus(204);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.post('/api/posts/:id/like', async (req, res) => {
  try {
    await connectDB();
    const { id } = req.params;
    const { userId } = req.body;
    const collection = getCollection('posts');

    const post = await collection.findOne({ id });
    if (!post) {
      return res.status(404).send('Post not found');
    }

    const likes = post.likes || [];
    const isLiked = likes.includes(userId);

    if (isLiked) {
      // Unlike
      const updatedLikes = likes.filter(uid => uid !== userId);
      await collection.updateOne({ id }, { $set: { likes: updatedLikes } });
      post.likes = updatedLikes;
    } else {
      // Like
      const updatedLikes = [...likes, userId];
      await collection.updateOne({ id }, { $set: { likes: updatedLikes } });
      post.likes = updatedLikes;
    }

    res.json(post);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.post('/api/posts/:id/comments', async (req, res) => {
  try {
    await connectDB();
    const { id } = req.params;
    const comment = req.body;
    const collection = getCollection('posts');

    const post = await collection.findOne({ id });
    if (!post) {
      return res.status(404).send('Post not found');
    }

    const comments = post.comments || [];
    const updatedComments = [...comments, comment];
    await collection.updateOne({ id }, { $set: { comments: updatedComments } });
    post.comments = updatedComments;

    res.json(post);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

// Land Areas API Routes
app.get('/api/land-areas', async (req, res) => {
  try {
    await connectDB();
    const { userId } = req.query;
    const collection = getCollection('land_areas');
    const areas = await collection.find({ userId }).sort({ createdAt: -1 }).toArray();
    res.json(areas);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.post('/api/land-areas', async (req, res) => {
  try {
    await connectDB();
    const area = req.body;
    if (!area.id) area.id = String(Date.now());
    area.createdAt = area.createdAt || Date.now();
    area.updatedAt = area.updatedAt || area.createdAt;
    const collection = getCollection('land_areas');
    await collection.insertOne(area);
    res.status(201).json(area);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.delete('/api/land-areas/:id', async (req, res) => {
  try {
    await connectDB();
    const { id } = req.params;
    const collection = getCollection('land_areas');
    const result = await collection.deleteOne({ id });
    if (result.deletedCount === 0) {
      return res.status(404).send('Land area not found');
    }
    res.sendStatus(204);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

// Resources API Routes
app.post('/api/resources', async (req, res) => {
  try {
    await connectDB();
    const resource = req.body;
    if (!resource.id) {
      resource.id = String(Date.now());
    }
    resource.createdAt = resource.createdAt || Date.now();
    const collection = getCollection('resources');
    await collection.insertOne(resource);
    res.status(201).json(resource);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.get('/api/resources', async (req, res) => {
  try {
    await connectDB();
    const { lat, lng, radius, userId } = req.query;
    const collection = getCollection('resources');
    const r = radius ? Number(radius) : 10000;
    const hasCoords = lat !== undefined && lng !== undefined;
    if (userId && !hasCoords) {
      const mine = await collection.find({ userId }).toArray();
      return res.json(mine);
    }
    if (db && hasCoords) {
      const results = await collection.find({
        location: {
          $near: {
            $geometry: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
            $maxDistance: r
          }
        }
      }).toArray();
      return res.json(results);
    }
    const all = userId ? await collection.find({ userId }).toArray() : await collection.find({}).toArray();
    if (!hasCoords) {
      return res.json(all);
    }
    const clat = Number(lat);
    const clng = Number(lng);
    const toRad = (v) => v * Math.PI / 180;
    const filtered = all.filter(item => {
      const coords = item?.location?.coordinates;
      if (!coords || coords.length !== 2) return false;
      const ilng = coords[0];
      const ilat = coords[1];
      const R = 6371000;
      const dLat = toRad(ilat - clat);
      const dLng = toRad(ilng - clng);
      const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(clat)) * Math.cos(toRad(ilat)) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const d = R * c;
      return d <= r;
    });
    res.json(filtered);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

// Listings API Routes
app.post('/api/listings', async (req, res) => {
  try {
    await connectDB();
    const listing = req.body;
    if (!listing.id) listing.id = String(Date.now());
    listing.createdAt = listing.createdAt || Date.now();
    listing.status = listing.status || 'ACTIVE';
    const collection = getCollection('listings');
    await collection.insertOne(listing);
    res.status(201).json(listing);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.get('/api/listings', async (req, res) => {
  try {
    await connectDB();
    const { userId, lat, lng, radius, cropName, status } = req.query;
    const collection = getCollection('listings');
    const baseQuery = {};
    if (userId) baseQuery.userId = userId;
    if (status) baseQuery.status = status;
    if (cropName) baseQuery.cropName = cropName;
    const r = radius ? Number(radius) : 20000;
    const hasCoords = lat !== undefined && lng !== undefined;
    if (db && hasCoords) {
      const results = await collection.find({
        ...baseQuery,
        location: {
          $near: {
            $geometry: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
            $maxDistance: r
          }
        }
      }).toArray();
      return res.json(results);
    }
    const all = await collection.find(baseQuery).toArray();
    if (!hasCoords) {
      return res.json(all);
    }
    const clat = Number(lat);
    const clng = Number(lng);
    const toRad = (v) => v * Math.PI / 180;
    const filtered = all.filter(item => {
      const coords = item?.location?.coordinates;
      if (!coords || coords.length !== 2) return false;
      const ilng = coords[0];
      const ilat = coords[1];
      const R = 6371000;
      const dLat = toRad(ilat - clat);
      const dLng = toRad(ilng - clng);
      const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(clat)) * Math.cos(toRad(ilat)) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const d = R * c;
      return d <= r;
    });
    res.json(filtered);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.put('/api/listings/:id', async (req, res) => {
  try {
    await connectDB();
    const { id } = req.params;
    const listing = req.body;
    const collection = getCollection('listings');
    const result = await collection.updateOne({ id }, { $set: listing });
    if (result.matchedCount === 0) {
      return res.status(404).send('Listing not found');
    }
    res.json(listing);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.delete('/api/listings/:id', async (req, res) => {
  try {
    await connectDB();
    const { id } = req.params;
    const collection = getCollection('listings');
    const result = await collection.deleteOne({ id });
    if (result.deletedCount === 0) {
      return res.status(404).send('Listing not found');
    }
    res.sendStatus(204);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "dist", "index.html"));
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log("Server running on port", port);
});

