import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, X, Plus, Check, Trash2, Clock, Tag } from 'lucide-react';
import { Reminder } from '../types';
import { db } from '../services/dbService';
import { useLanguage } from '../contexts/LanguageContext';

interface CalendarProps {
  onClose: () => void;
}

interface Holiday {
  date: string;
  name: string;
  type: 'national' | 'agricultural';
}

const INDIAN_HOLIDAYS_2024_2025: Holiday[] = [
  { date: '2024-01-26', name: 'Republic Day', type: 'national' },
  { date: '2024-03-25', name: 'Holi', type: 'national' },
  { date: '2024-04-11', name: 'Eid ul-Fitr', type: 'national' },
  { date: '2024-04-17', name: 'Ram Navami', type: 'national' },
  { date: '2024-05-23', name: 'Buddha Purnima', type: 'national' },
  { date: '2024-08-15', name: 'Independence Day', type: 'national' },
  { date: '2024-08-26', name: 'Janmashtami', type: 'national' },
  { date: '2024-09-16', name: 'Milad un-Nabi', type: 'national' },
  { date: '2024-10-02', name: 'Gandhi Jayanti', type: 'national' },
  { date: '2024-10-12', name: 'Dussehra', type: 'national' },
  { date: '2024-10-31', name: 'Diwali', type: 'national' },
  { date: '2024-11-01', name: 'Diwali (Day 2)', type: 'national' },
  { date: '2024-11-15', name: 'Guru Nanak Jayanti', type: 'national' },
  { date: '2024-12-25', name: 'Christmas', type: 'national' },
  { date: '2025-01-26', name: 'Republic Day', type: 'national' },
  { date: '2025-03-14', name: 'Holi', type: 'national' },
  { date: '2025-04-18', name: 'Good Friday', type: 'national' },
  { date: '2025-04-21', name: 'Eid ul-Fitr', type: 'national' },
];

const Calendar: React.FC<CalendarProps> = ({ onClose }) => {
  const { t } = useLanguage();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [newReminder, setNewReminder] = useState({
    title: '',
    description: '',
    category: 'work' as const,
    time: ''
  });

  useEffect(() => {
    loadReminders();
  }, []);

  const loadReminders = async () => {
    const user = db.users.getSession();
    if (user) {
      const loaded = await db.reminders.findAll(user.id);
      setReminders(loaded);
    }
  };

  const getCalendarDays = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }
    return days;
  };

  const formatDateString = (day: number): string => {
    const year = currentDate.getFullYear();
    const month = String(currentDate.getMonth() + 1).padStart(2, '0');
    const date = String(day).padStart(2, '0');
    return `${year}-${month}-${date}`;
  };

  const getRemindersForDate = (day: number | null): Reminder[] => {
    if (!day) return [];
    const dateStr = formatDateString(day);
    return reminders.filter(r => r.date === dateStr && !r.isCompleted);
  };

  const getHolidaysForDate = (day: number | null): Holiday[] => {
    if (!day) return [];
    const dateStr = formatDateString(day);
    return INDIAN_HOLIDAYS_2024_2025.filter(h => h.date === dateStr);
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDate || !newReminder.title) return;

    const user = db.users.getSession();
    console.log('User session for reminder:', user);

    if (user) {
      const reminder: Reminder = {
        id: Date.now().toString(),
        userId: user.id,
        title: newReminder.title,
        description: newReminder.description,
        date: selectedDate,
        time: newReminder.time || undefined,
        category: newReminder.category,
        isCompleted: false,
        createdAt: Date.now()
      };

      console.log('Saving reminder:', reminder);

      try {
        await db.reminders.create(reminder);
        console.log('Reminder saved successfully');
        setNewReminder({ title: '', description: '', category: 'work', time: '' });
        setShowAddForm(false);
        loadReminders();
      } catch (error) {
        console.error('Error saving reminder:', error);
        alert('Failed to save reminder. Please try again.');
      }
    } else {
      console.error('User session not found. Please log in again.');
      alert('User session not found. Please log in again.');
    }
  };

  const handleCompleteReminder = async (id: string) => {
    const reminder = reminders.find(r => r.id === id);
    if (reminder) {
      await db.reminders.update({ ...reminder, isCompleted: true });
      loadReminders();
    }
  };

  const handleDeleteReminder = async (id: string) => {
    await db.reminders.delete(id);
    loadReminders();
  };

  const previousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1));
  };

  const calendarDays = getCalendarDays();
  const monthName = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const selectedDateReminders = selectedDate ? reminders.filter(r => r.date === selectedDate && !r.isCompleted) : [];
  const selectedDateHolidays = selectedDate ? getHolidaysForDate(parseInt(selectedDate.split('-')[2])) : [];

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      'work': 'bg-primary-subtle text-primary',
      'irrigation': 'bg-info-subtle text-info',
      'pesticide': 'bg-danger-subtle text-danger',
      'fertilizer': 'bg-warning-subtle text-warning',
      'harvest': 'bg-success-subtle text-success',
      'other': 'bg-secondary-subtle text-secondary'
    };
    return colors[category] || colors['other'];
  };

  return (
    <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex={-1}>
      <div className="modal-dialog modal-lg modal-dialog-centered">
        <div className="modal-content rounded-4 border-0 shadow-lg">
          <div className="p-4 border-bottom d-flex justify-content-between align-items-center">
            <h5 className="m-0 fw-bold">Calendar & Reminders</h5>
            <button onClick={onClose} className="btn-close"></button>
          </div>

          <div className="p-4">
            <div className="row g-4">
              {/* Calendar Section */}
              <div className="col-lg-6">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <button onClick={previousMonth} className="btn btn-light btn-sm">
                    <ChevronLeft size={18} />
                  </button>
                  <h6 className="fw-bold mb-0">{monthName}</h6>
                  <button onClick={nextMonth} className="btn btn-light btn-sm">
                    <ChevronRight size={18} />
                  </button>
                </div>

                <div className="table-responsive">
                  <table className="table table-borderless text-center small">
                    <thead>
                      <tr>
                        <th className="fw-bold text-secondary">Sun</th>
                        <th className="fw-bold text-secondary">Mon</th>
                        <th className="fw-bold text-secondary">Tue</th>
                        <th className="fw-bold text-secondary">Wed</th>
                        <th className="fw-bold text-secondary">Thu</th>
                        <th className="fw-bold text-secondary">Fri</th>
                        <th className="fw-bold text-secondary">Sat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: Math.ceil(calendarDays.length / 7) }).map((_, weekIdx) => (
                        <tr key={weekIdx}>
                          {calendarDays.slice(weekIdx * 7, (weekIdx + 1) * 7).map((day, dayIdx) => {
                            const dateStr = day ? formatDateString(day) : null;
                            const dayReminders = day ? getRemindersForDate(day) : [];
                            const dayHolidays = day ? getHolidaysForDate(day) : [];
                            const isSelected = dateStr === selectedDate;

                            return (
                              <td
                                key={dayIdx}
                                onClick={() => day && setSelectedDate(dateStr)}
                                className={`p-2 cursor-pointer rounded-3 position-relative ${
                                  day ? 'cursor-pointer hover-bg-light' : ''
                                } ${isSelected ? 'bg-success-subtle' : ''}`}
                                style={{ cursor: day ? 'pointer' : 'default', minHeight: '60px' }}
                              >
                                {day && (
                                  <>
                                    <div className="fw-bold text-dark">{day}</div>
                                    {dayReminders.length > 0 && (
                                      <div className="small text-primary fw-bold mt-1">
                                        {dayReminders.length} reminder{dayReminders.length > 1 ? 's' : ''}
                                      </div>
                                    )}
                                    {dayHolidays.length > 0 && (
                                      <div className="small text-danger fw-bold mt-1">🎉 Holiday</div>
                                    )}
                                  </>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Details Section */}
              <div className="col-lg-6">
                {selectedDate ? (
                  <>
                    <h6 className="fw-bold mb-3">
                      {new Date(selectedDate).toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </h6>

                    {/* Holidays */}
                    {selectedDateHolidays.length > 0 && (
                      <div className="mb-3">
                        <h6 className="small fw-bold text-danger mb-2">🎉 Holidays</h6>
                        {selectedDateHolidays.map((holiday, idx) => (
                          <div key={idx} className="alert alert-danger py-2 px-3 mb-2">
                            <p className="mb-0 small fw-medium">{holiday.name}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Reminders */}
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <h6 className="small fw-bold text-secondary mb-0">Tasks</h6>
                      <button
                        onClick={() => setShowAddForm(true)}
                        className="btn btn-sm btn-success d-flex align-items-center gap-1"
                      >
                        <Plus size={14} /> Add
                      </button>
                    </div>

                    <div className="d-flex flex-column gap-2" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                      {selectedDateReminders.length === 0 ? (
                        <p className="text-muted small mb-0">No reminders for this date</p>
                      ) : (
                        selectedDateReminders.map(reminder => (
                          <div key={reminder.id} className={`p-2 rounded-3 border ${getCategoryColor(reminder.category)}`}>
                            <div className="d-flex justify-content-between align-items-start gap-2">
                              <div className="flex-grow-1">
                                <p className="fw-bold small mb-1">{reminder.title}</p>
                                {reminder.description && (
                                  <p className="text-muted small mb-1">{reminder.description}</p>
                                )}
                                <div className="d-flex gap-2">
                                  <span className="badge bg-opacity-50">{reminder.category}</span>
                                  {reminder.time && (
                                    <span className="small d-flex align-items-center gap-1">
                                      <Clock size={12} /> {reminder.time}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="d-flex gap-1">
                                <button
                                  onClick={() => handleCompleteReminder(reminder.id)}
                                  className="btn btn-sm btn-light"
                                  title="Mark complete"
                                >
                                  <Check size={14} />
                                </button>
                                <button
                                  onClick={() => handleDeleteReminder(reminder.id)}
                                  className="btn btn-sm btn-light text-danger"
                                  title="Delete"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-muted text-center py-5">Select a date to view or add reminders</p>
                )}
              </div>
            </div>

            {/* Add Reminder Form */}
            {showAddForm && selectedDate && (
              <div className="mt-4 pt-4 border-top">
                <h6 className="fw-bold mb-3">Add Reminder</h6>
                <form onSubmit={handleAddReminder} className="d-flex flex-column gap-2">
                  <div>
                    <input
                      type="text"
                      placeholder="Reminder title"
                      value={newReminder.title}
                      onChange={e => setNewReminder({ ...newReminder, title: e.target.value })}
                      className="form-control form-control-sm"
                      required
                    />
                  </div>
                  <div>
                    <textarea
                      placeholder="Description (optional)"
                      value={newReminder.description}
                      onChange={e => setNewReminder({ ...newReminder, description: e.target.value })}
                      className="form-control form-control-sm"
                      rows={2}
                    />
                  </div>
                  <div className="row g-2">
                    <div className="col">
                      <select
                        value={newReminder.category}
                        onChange={e => setNewReminder({ ...newReminder, category: e.target.value as any })}
                        className="form-select form-select-sm"
                      >
                        <option value="work">Work</option>
                        <option value="irrigation">Irrigation</option>
                        <option value="pesticide">Pesticide</option>
                        <option value="fertilizer">Fertilizer</option>
                        <option value="harvest">Harvest</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div className="col">
                      <input
                        type="time"
                        value={newReminder.time}
                        onChange={e => setNewReminder({ ...newReminder, time: e.target.value })}
                        className="form-control form-control-sm"
                      />
                    </div>
                  </div>
                  <div className="d-flex gap-2">
                    <button type="button" onClick={() => setShowAddForm(false)} className="btn btn-light btn-sm flex-grow-1">
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-success btn-sm flex-grow-1">
                      Save Reminder
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Calendar;
