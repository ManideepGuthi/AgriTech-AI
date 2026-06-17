import React, { useState, useEffect } from 'react';
import { MessageSquare, Heart, Share2, Plus, Send, User, Calendar, Edit2, Trash2, Image, Video, X } from 'lucide-react';
import { CommunityPost, CommunityComment } from '../types';
import { db } from '../services/dbService';
import { useLanguage } from '../contexts/LanguageContext';

const Community: React.FC = () => {
  const { t } = useLanguage();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [newPostContent, setNewPostContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [editingPost, setEditingPost] = useState<CommunityPost | null>(null);
  const [editContent, setEditContent] = useState('');
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [selectedVideos, setSelectedVideos] = useState<File[]>([]);
  const [editImages, setEditImages] = useState<string[]>([]);
  const [editVideos, setEditVideos] = useState<string[]>([]);
  const [commentingPost, setCommentingPost] = useState<CommunityPost | null>(null);
  const [newComment, setNewComment] = useState('');
  const [sharingPost, setSharingPost] = useState<CommunityPost | null>(null);
  const [shareContent, setShareContent] = useState('');

  useEffect(() => {
    loadPosts();
    const currentUser = db.users.getSession();
    console.log('Current user session:', currentUser);
    setUser(currentUser);
  }, []);

  const loadPosts = async () => {
    try {
      const allPosts = await db.posts.findAll();
      setPosts(allPosts.sort((a, b) => b.timestamp - a.timestamp));
    } catch (error) {
      console.error('Failed to load posts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePost = async () => {
    if (!newPostContent.trim() || !user) return;

    try {
      // Convert selected files to base64
      const imagePromises = selectedImages.map(file => convertFileToBase64(file));
      const videoPromises = selectedVideos.map(file => convertFileToBase64(file));

      const [images, videos] = await Promise.all([
        Promise.all(imagePromises),
        Promise.all(videoPromises)
      ]);

      const newPost: CommunityPost = {
        id: Date.now().toString(),
        userId: user.id,
        userName: user.name,
        content: newPostContent,
        images: images.length > 0 ? images : undefined,
        videos: videos.length > 0 ? videos : undefined,
        timestamp: Date.now(),
        likes: [],
        comments: []
      };

      await db.posts.create(newPost);
      setNewPostContent('');
      setSelectedImages([]);
      setSelectedVideos([]);
      setShowCreatePost(false);
      loadPosts();
    } catch (error) {
      console.error('Failed to create post:', error);
    }
  };

  const handleLike = async (postId: string) => {
    if (!user) return;

    try {
      await db.posts.like(postId, user.id);
      loadPosts();
    } catch (error) {
      console.error('Failed to like post:', error);
    }
  };

  const handleEditPost = (post: CommunityPost) => {
    console.log('Editing post:', post.id, 'User:', user?.id, 'Post owner:', post.userId);
    setEditingPost(post);
    setEditContent(post.content);
  };

  const handleUpdatePost = async () => {
    if (!editingPost || !editContent.trim()) return;

    try {
      console.log('Updating post:', editingPost.id, 'with content:', editContent);
      const updatedPost: CommunityPost = {
        id: editingPost.id,
        userId: editingPost.userId,
        userName: editingPost.userName,
        userAvatar: editingPost.userAvatar,
        content: editContent,
        images: editingPost.images,
        videos: editingPost.videos,
        timestamp: editingPost.timestamp,
        likes: editingPost.likes,
        comments: editingPost.comments,
        edited: true,
        editedAt: Date.now()
      };
      console.log('Updated post object:', updatedPost);
      await db.posts.update(updatedPost);
      setEditingPost(null);
      setEditContent('');
      loadPosts();
    } catch (error) {
      console.error('Failed to update post:', error);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!window.confirm('Are you sure you want to delete this post? This action cannot be undone.')) return;

    try {
      await db.posts.delete(postId);
      loadPosts();
    } catch (error) {
      console.error('Failed to delete post:', error);
    }
  };

  const formatTime = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  // Multimedia handling functions
  const handleImageSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    const validImages = files.filter(file => file.type.startsWith('image/'));
    setSelectedImages(prev => [...prev, ...validImages].slice(0, 5)); // Max 5 images
  };

  const handleVideoSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    const validVideos = files.filter(file => file.type.startsWith('video/'));
    setSelectedVideos(prev => [...prev, ...validVideos].slice(0, 2)); // Max 2 videos
  };

  const removeImage = (index: number) => {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
  };

  const removeVideo = (index: number) => {
    setSelectedVideos(prev => prev.filter((_, i) => i !== index));
  };

  const convertFileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  // Comment handling functions
  const handleComment = (post: CommunityPost) => {
    setCommentingPost(post);
    setNewComment('');
  };

  const handleAddComment = async () => {
    if (!newComment.trim() || !commentingPost) return;

    try {
      const comment: CommunityComment = {
        id: Date.now().toString(),
        userId: user ? user.id : 'anonymous',
        userName: user ? user.name : 'Anonymous User',
        content: newComment,
        timestamp: Date.now(),
        likes: []
      };

      await db.posts.addComment(commentingPost.id, comment);
      setCommentingPost(null);
      setNewComment('');
      loadPosts();
    } catch (error) {
      console.error('Failed to add comment:', error);
    }
  };

  // Share handling functions
  const handleShare = (post: CommunityPost) => {
    setSharingPost(post);
    setShareContent(`Shared from ${post.userName}: "${post.content}"`);
  };

  const handleSharePost = async () => {
    if (!shareContent.trim() || !sharingPost || !user) return;

    try {
      const sharedPost: CommunityPost = {
        id: Date.now().toString(),
        userId: user.id,
        userName: user.name,
        content: shareContent,
        timestamp: Date.now(),
        likes: [],
        comments: []
      };

      await db.posts.create(sharedPost);
      setSharingPost(null);
      setShareContent('');
      loadPosts();
    } catch (error) {
      console.error('Failed to share post:', error);
      alert('Failed to share post. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center min-vh-50">
        <div className="spinner-border text-success" role="status"></div>
      </div>
    );
  }

  return (
    <div className="d-flex flex-column gap-4">
      {/* Header */}
      <div className="card p-4 shadow-sm border-0">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h2 className="h4 fw-bold text-dark mb-1">Community</h2>
            <p className="text-secondary mb-0">Connect with other farmers and share knowledge</p>
          </div>
          <button
            onClick={() => setShowCreatePost(true)}
            className="btn btn-success d-flex align-items-center gap-2"
          >
            <Plus size={18} />
            Share Post
          </button>
        </div>
      </div>

      {/* Create Post Modal */}
      {showCreatePost && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex={-1}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header border-0 pb-0">
                <h5 className="modal-title fw-bold">Create New Post</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowCreatePost(false)}
                ></button>
              </div>
              <div className="modal-body">
                <textarea
                  className="form-control border-0 bg-light"
                  rows={4}
                  placeholder="Share your farming experience, ask questions, or help other farmers..."
                  value={newPostContent}
                  onChange={(e) => setNewPostContent(e.target.value)}
                  style={{ resize: 'none' }}
                />

                {/* Multimedia Upload Section */}
                <div className="mt-3">
                  <div className="d-flex gap-2 mb-3">
                    <label className="btn btn-outline-success btn-sm">
                      <Image size={16} className="me-1" />
                      Add Images
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={handleImageSelect}
                        style={{ display: 'none' }}
                      />
                    </label>
                    <label className="btn btn-outline-primary btn-sm">
                      <Video size={16} className="me-1" />
                      Add Videos
                      <input
                        type="file"
                        multiple
                        accept="video/*"
                        onChange={handleVideoSelect}
                        style={{ display: 'none' }}
                      />
                    </label>
                  </div>

                  {/* Image Previews */}
                  {selectedImages.length > 0 && (
                    <div className="mb-3">
                      <small className="text-muted">Selected Images:</small>
                      <div className="d-flex gap-2 flex-wrap mt-2">
                        {selectedImages.map((file, index) => (
                          <div key={index} className="position-relative">
                            <img
                              src={URL.createObjectURL(file)}
                              alt={`Preview ${index + 1}`}
                              className="rounded"
                              style={{ width: '80px', height: '80px', objectFit: 'cover' }}
                            />
                            <button
                              type="button"
                              className="btn btn-sm btn-danger position-absolute top-0 end-0 rounded-circle p-0"
                              style={{ width: '20px', height: '20px', fontSize: '12px' }}
                              onClick={() => removeImage(index)}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Video Previews */}
                  {selectedVideos.length > 0 && (
                    <div className="mb-3">
                      <small className="text-muted">Selected Videos:</small>
                      <div className="d-flex gap-2 flex-wrap mt-2">
                        {selectedVideos.map((file, index) => (
                          <div key={index} className="position-relative">
                            <video
                              src={URL.createObjectURL(file)}
                              className="rounded"
                              style={{ width: '80px', height: '80px', objectFit: 'cover' }}
                              muted
                            />
                            <button
                              type="button"
                              className="btn btn-sm btn-danger position-absolute top-0 end-0 rounded-circle p-0"
                              style={{ width: '20px', height: '20px', fontSize: '12px' }}
                              onClick={() => removeVideo(index)}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <small className="text-muted">
                    Max 5 images and 2 videos. Total file size should be under 50MB.
                  </small>
                </div>
              </div>
              <div className="modal-footer border-0 pt-0">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => {
                    setShowCreatePost(false);
                    setNewPostContent('');
                    setSelectedImages([]);
                    setSelectedVideos([]);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={handleCreatePost}
                  disabled={!newPostContent.trim()}
                >
                  <Send size={16} className="me-2" />
                  Post
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Post Modal */}
      {editingPost && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex={-1}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header border-0 pb-0">
                <h5 className="modal-title fw-bold">Edit Post</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setEditingPost(null)}
                ></button>
              </div>
              <div className="modal-body">
                <textarea
                  className="form-control border-0 bg-light"
                  rows={4}
                  placeholder="Edit your post..."
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  style={{ resize: 'none' }}
                />
              </div>
              <div className="modal-footer border-0 pt-0">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setEditingPost(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={handleUpdatePost}
                  disabled={!editContent.trim()}
                >
                  <Edit2 size={16} className="me-2" />
                  Update
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Comment Modal */}
      {commentingPost && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex={-1}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header border-0 pb-0">
                <h5 className="modal-title fw-bold">Comments</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setCommentingPost(null)}
                ></button>
              </div>
              <div className="modal-body">
                {/* Original Post Preview */}
                <div className="mb-4 p-3 bg-light rounded-3">
                  <div className="d-flex align-items-center gap-2 mb-2">
                    <div className="bg-success-subtle rounded-circle p-1">
                      <User size={16} className="text-success" />
                    </div>
                    <span className="fw-bold text-dark small">{commentingPost.userName}</span>
                    <span className="text-muted small">{formatTime(commentingPost.timestamp)}</span>
                  </div>
                  <p className="mb-0 text-dark small">{commentingPost.content}</p>
                </div>

                {/* Existing Comments */}
                {commentingPost.comments && commentingPost.comments.length > 0 && (
                  <div className="mb-4">
                    <h6 className="fw-bold text-dark mb-3">Comments ({commentingPost.comments.length})</h6>
                    <div className="d-flex flex-column gap-3" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                      {commentingPost.comments.map((comment) => (
                        <div key={comment.id} className="d-flex gap-3">
                          <div className="bg-secondary-subtle rounded-circle p-2 flex-shrink-0" style={{ width: '32px', height: '32px' }}>
                            <User size={16} className="text-secondary" />
                          </div>
                          <div className="flex-grow-1">
                            <div className="bg-light rounded-3 p-3">
                              <div className="d-flex align-items-center gap-2 mb-1">
                                <span className="fw-bold text-dark small">{comment.userName}</span>
                                <span className="text-muted small">{formatTime(comment.timestamp)}</span>
                              </div>
                              <p className="mb-0 text-dark small">{comment.content}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Add Comment Section */}
                <div className="border-top pt-3">
                  <h6 className="fw-bold text-dark mb-3">Add a Comment</h6>
                  <textarea
                    className="form-control border-0 bg-light"
                    rows={3}
                    placeholder="Share your thoughts..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    style={{ resize: 'none' }}
                  />
                </div>
              </div>
              <div className="modal-footer border-0 pt-0">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setCommentingPost(null)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={handleAddComment}
                  disabled={!newComment.trim()}
                >
                  <Send size={16} className="me-2" />
                  Post Comment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {sharingPost && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex={-1}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header border-0 pb-0">
                <h5 className="modal-title fw-bold">Share Post</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setSharingPost(null)}
                ></button>
              </div>
              <div className="modal-body">
                <div className="mb-3">
                  <small className="text-muted">Sharing post from: {sharingPost.userName}</small>
                  <p className="text-dark mt-1">{sharingPost.content}</p>
                </div>
                <textarea
                  className="form-control border-0 bg-light"
                  rows={3}
                  placeholder="Add a message (optional)..."
                  value={shareContent}
                  onChange={(e) => setShareContent(e.target.value)}
                  style={{ resize: 'none' }}
                />
              </div>
              <div className="modal-footer border-0 pt-0">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setSharingPost(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={handleSharePost}
                  disabled={!shareContent.trim()}
                >
                  <Share2 size={16} className="me-2" />
                  Share
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Posts Feed */}
      <div className="d-flex flex-column gap-3">
        {posts.length === 0 ? (
          <div className="card p-5 text-center border-0 shadow-sm">
            <div className="mb-3">
              <MessageSquare size={48} className="text-secondary opacity-50" />
            </div>
            <h5 className="text-secondary">No posts yet</h5>
            <p className="text-muted">Be the first to share your farming experience!</p>
            <button
              onClick={() => setShowCreatePost(true)}
              className="btn btn-success"
            >
              Create First Post
            </button>
          </div>
        ) : (
          posts.map((post) => (
            <div key={post.id} className="card border-0 shadow-sm">
              <div className="card-body p-4">
                {/* Post Header */}
                <div className="d-flex align-items-center gap-3 mb-3">
                  <div className="bg-success-subtle rounded-circle p-2">
                    <User size={20} className="text-success" />
                  </div>
                  <div className="flex-grow-1">
                    <h6 className="mb-0 fw-bold text-dark">{post.userName}</h6>
                    <small className="text-muted d-flex align-items-center gap-1">
                      <Calendar size={12} />
                      {formatTime(post.timestamp)}
                    </small>
                  </div>
                </div>

                {/* Post Content */}
                <p className="mb-3 text-dark">
                  {post.content}
                  {post.edited && (
                    <small className="text-muted ms-2">(edited)</small>
                  )}
                </p>

                {/* Multimedia Display */}
                {post.images && post.images.length > 0 && (
                  <div className="mb-3">
                    <div className={`d-flex gap-2 flex-wrap ${post.images.length > 1 ? 'justify-content-center' : ''}`}>
                      {post.images.map((image, index) => (
                        <img
                          key={index}
                          src={image}
                          alt={`Post image ${index + 1}`}
                          className="rounded shadow-sm"
                          style={{
                            maxWidth: post.images!.length === 1 ? '100%' : '200px',
                            maxHeight: post.images!.length === 1 ? '400px' : '200px',
                            width: 'auto',
                            height: 'auto',
                            objectFit: 'cover',
                            cursor: 'pointer'
                          }}
                          onClick={() => window.open(image, '_blank')}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {post.videos && post.videos.length > 0 && (
                  <div className="mb-3">
                    <div className={`d-flex gap-2 flex-wrap ${post.videos.length > 1 ? 'justify-content-center' : ''}`}>
                      {post.videos.map((video, index) => (
                        <video
                          key={index}
                          src={video}
                          controls
                          className="rounded shadow-sm"
                          style={{
                            maxWidth: post.videos!.length === 1 ? '100%' : '300px',
                            maxHeight: post.videos!.length === 1 ? '400px' : '200px',
                            width: 'auto',
                            height: 'auto',
                            objectFit: 'cover'
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Post Actions */}
                <div className="d-flex align-items-center justify-content-between pt-2 border-top">
                  <div className="d-flex align-items-center gap-3">
                    <button
                      onClick={() => handleLike(post.id)}
                      className={`btn btn-sm d-flex align-items-center gap-1 ${
                        user && post.likes.includes(user.id)
                          ? 'btn-danger text-white'
                          : 'btn-outline-danger'
                      }`}
                    >
                      <Heart size={16} fill={user && post.likes.includes(user.id) ? 'currentColor' : 'none'} />
                      {post.likes.length}
                    </button>
                    <button
                      onClick={() => handleComment(post)}
                      className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
                    >
                      <MessageSquare size={16} />
                      {post.comments.length}
                    </button>
                    <button
                      onClick={() => handleShare(post)}
                      className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
                    >
                      <Share2 size={16} />
                      Share
                    </button>
                  </div>

                  {/* Edit/Delete buttons for post owner */}
                  {user && post.userId === user.id && (
                    <div className="d-flex align-items-center gap-2">
                      <button
                        onClick={() => handleEditPost(post)}
                        className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1"
                      >
                        <Edit2 size={14} />
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeletePost(post.id)}
                        className="btn btn-sm btn-outline-danger d-flex align-items-center gap-1"
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                {/* Comments Section */}
                {post.comments && post.comments.length > 0 && (
                  <div className="mt-3 pt-3 border-top">
                    <div className="d-flex flex-column gap-3">
                      {post.comments.map((comment) => (
                        <div key={comment.id} className="d-flex gap-3">
                          <div className="bg-secondary-subtle rounded-circle p-2 flex-shrink-0" style={{ width: '32px', height: '32px' }}>
                            <User size={16} className="text-secondary" />
                          </div>
                          <div className="flex-grow-1">
                            <div className="bg-light rounded-3 p-3">
                              <div className="d-flex align-items-center gap-2 mb-1">
                                <span className="fw-bold text-dark small">{comment.userName}</span>
                                <span className="text-muted small">{formatTime(comment.timestamp)}</span>
                              </div>
                              <p className="mb-0 text-dark small">{comment.content}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Community;
