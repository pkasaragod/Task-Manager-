import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, GripVertical, Check, Play, Pause, Square, Clock, Calendar, Bell, Timer, Flame, Tag, Folder, ChevronDown, ChevronRight, Pin, Repeat } from 'lucide-react';

interface Subtask {
  id: number;
  text: string;
  completed: boolean;
}

interface Task {
  id: number;
  text: string;
  priority: 'low' | 'medium' | 'high';
  dueDate: string | null;
  tags: string[];
  projectId: number | null;
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly';
  completed: boolean;
  pinned: boolean;
  createdAt: string;
  completedAt?: string | null;
  timeSpent: number;
  isTracking: boolean;
  trackingStartTime: number | null;
  reminderEnabled: boolean;
  reminderSent: boolean;
  subtasks: Subtask[];
}

interface Project {
  id: number;
  name: string;
  color: string;
  createdAt: string;
}

interface CalendarDay {
  day: number;
  tasks: Task[];
}

const TaskManager = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [newTask, setNewTask] = useState('');
  const [newPriority, setNewPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [newDueDate, setNewDueDate] = useState('');
  const [newTags, setNewTags] = useState('');
  const [newProject, setNewProject] = useState<number | ''>('');
  const [newRecurrence, setNewRecurrence] = useState<'none' | 'daily' | 'weekly' | 'monthly'>('none');
  const [filter, setFilter] = useState<'all' | 'active' | 'completed' | 'today' | 'overdue' | 'pinned'>('all');
  const [selectedProject, setSelectedProject] = useState<number | 'all'>('all');
  const [draggedTask, setDraggedTask] = useState<Task | null>(null);
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [expandedTasks, setExpandedTasks] = useState<number[]>([]);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectColor, setNewProjectColor] = useState('blue');
  
  // Pomodoro Timer State
  const [activeTimer, setActiveTimer] = useState<number | null>(null);
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<'work' | 'break'>('work');
  const timerInterval = useRef<NodeJS.Timeout | null>(null);
  
  // Streak State
  const [streak, setStreak] = useState(0);
  const [lastCompletionDate, setLastCompletionDate] = useState<string | null>(null);

  useEffect(() => {
    const savedTasks = JSON.parse(localStorage.getItem('tasks') || '[]');
    const savedProjects = JSON.parse(localStorage.getItem('projects') || '[]');
    const savedStreak = JSON.parse(localStorage.getItem('streak') || '0');
    const savedLastDate = localStorage.getItem('lastCompletionDate');
    
    setTasks(savedTasks);
    setProjects(savedProjects);
    setStreak(savedStreak);
    setLastCompletionDate(savedLastDate);
    
    requestNotificationPermission();
    checkReminders(savedTasks);
    checkRecurringTasks(savedTasks);
  }, []);

  useEffect(() => {
    localStorage.setItem('tasks', JSON.stringify(tasks));
    checkReminders(tasks);
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem('projects', JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    localStorage.setItem('streak', JSON.stringify(streak));
  }, [streak]);

  useEffect(() => {
    if (lastCompletionDate) {
      localStorage.setItem('lastCompletionDate', lastCompletionDate);
    }
  }, [lastCompletionDate]);

  useEffect(() => {
    if (isTimerRunning) {
      timerInterval.current = setInterval(() => {
        setTimerSeconds(prev => {
          if (prev <= 1) {
            handleTimerComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerInterval.current) {
        clearInterval(timerInterval.current);
      }
    }
    return () => {
      if (timerInterval.current) {
        clearInterval(timerInterval.current);
      }
    };
  }, [isTimerRunning]);

  const requestNotificationPermission = () => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  };

  const checkReminders = (taskList: Task[]) => {
    const now = new Date();
    taskList.forEach(task => {
      if (task.dueDate && !task.completed && task.reminderEnabled) {
        const dueDate = new Date(task.dueDate);
        const timeDiff = dueDate.getTime() - now.getTime();
        
        if (timeDiff > 0 && timeDiff < 3600000 && !task.reminderSent) {
          sendNotification(task);
          setTasks(prev => prev.map(t => 
            t.id === task.id ? { ...t, reminderSent: true } : t
          ));
        }
      }
    });
  };

  const checkRecurringTasks = (taskList: Task[]) => {
    const today = new Date().toDateString();
    const lastCheck = localStorage.getItem('lastRecurringCheck');
    
    if (lastCheck === today) return;
    
    taskList.forEach(task => {
      if (task.recurrence && task.recurrence !== 'none' && task.completed) {
        const lastCompleted = new Date(task.completedAt || task.createdAt);
        const daysSinceCompleted = Math.floor((Date.now() - lastCompleted.getTime()) / 86400000);
        
        let shouldRecur = false;
        if (task.recurrence === 'daily' && daysSinceCompleted >= 1) shouldRecur = true;
        if (task.recurrence === 'weekly' && daysSinceCompleted >= 7) shouldRecur = true;
        if (task.recurrence === 'monthly' && daysSinceCompleted >= 30) shouldRecur = true;
        
        if (shouldRecur) {
          const newTask: Task = {
            ...task,
            id: Date.now() + Math.random(),
            completed: false,
            completedAt: null,
            createdAt: new Date().toISOString(),
            reminderSent: false
          };
          setTasks(prev => [...prev, newTask]);
        }
      }
    });
    
    localStorage.setItem('lastRecurringCheck', today);
  };

  const sendNotification = (task: Task) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('Task Reminder', {
        body: `"${task.text}" is due soon!`,
        icon: '⏰'
      });
    }
  };

  const addProject = () => {
    if (newProjectName.trim()) {
      const project: Project = {
        id: Date.now(),
        name: newProjectName,
        color: newProjectColor,
        createdAt: new Date().toISOString()
      };
      setProjects([...projects, project]);
      setNewProjectName('');
      setShowProjectForm(false);
    }
  };

  const deleteProject = (id: number) => {
    setProjects(projects.filter(p => p.id !== id));
    setTasks(tasks.map(t => t.projectId === id ? { ...t, projectId: null } : t));
  };

  const addTask = (e?: React.KeyboardEvent | React.MouseEvent) => {
    if (e) e.preventDefault();
    if (newTask.trim()) {
      const task: Task = {
        id: Date.now(),
        text: newTask,
        priority: newPriority,
        dueDate: newDueDate || null,
        tags: newTags ? newTags.split(',').map(t => t.trim()) : [],
        projectId: newProject || null,
        recurrence: newRecurrence,
        completed: false,
        pinned: false,
        createdAt: new Date().toISOString(),
        timeSpent: 0,
        isTracking: false,
        trackingStartTime: null,
        reminderEnabled: !!newDueDate,
        reminderSent: false,
        subtasks: []
      };
      setTasks([...tasks, task]);
      setNewTask('');
      setNewDueDate('');
      setNewTags('');
      setNewProject('');
      setNewRecurrence('none');
    }
  };

  const addSubtask = (parentId: number, subtaskText: string) => {
    if (!subtaskText.trim()) return;
    
    setTasks(tasks.map(task => {
      if (task.id === parentId) {
        return {
          ...task,
          subtasks: [...task.subtasks, {
            id: Date.now(),
            text: subtaskText,
            completed: false
          }]
        };
      }
      return task;
    }));
  };

  const toggleSubtask = (taskId: number, subtaskId: number) => {
    setTasks(tasks.map(task => {
      if (task.id === taskId) {
        return {
          ...task,
          subtasks: task.subtasks.map(st =>
            st.id === subtaskId ? { ...st, completed: !st.completed } : st
          )
        };
      }
      return task;
    }));
  };

  const deleteSubtask = (taskId: number, subtaskId: number) => {
    setTasks(tasks.map(task => {
      if (task.id === taskId) {
        return {
          ...task,
          subtasks: task.subtasks.filter(st => st.id !== subtaskId)
        };
      }
      return task;
    }));
  };

  const deleteTask = (id: number) => {
    if (activeTimer === id) {
      stopTimer();
    }
    setTasks(tasks.filter(task => task.id !== id));
  };

  const toggleComplete = (id: number) => {
    const task = tasks.find(t => t.id === id);
    if (task && !task.completed) {
      updateStreak();
    }
    
    setTasks(tasks.map(task =>
      task.id === id ? { 
        ...task, 
        completed: !task.completed,
        completedAt: !task.completed ? new Date().toISOString() : null
      } : task
    ));
  };

  const togglePin = (id: number) => {
    setTasks(tasks.map(task =>
      task.id === id ? { ...task, pinned: !task.pinned } : task
    ));
  };

  const toggleExpanded = (id: number) => {
    setExpandedTasks(prev =>
      prev.includes(id) ? prev.filter(tid => tid !== id) : [...prev, id]
    );
  };

  const updateStreak = () => {
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    
    if (lastCompletionDate === today) {
      return;
    } else if (lastCompletionDate === yesterday || !lastCompletionDate) {
      setStreak(prev => prev + 1);
      setLastCompletionDate(today);
    } else {
      setStreak(1);
      setLastCompletionDate(today);
    }
  };

  const startPomodoro = (taskId: number) => {
    setActiveTimer(taskId);
    setTimerSeconds(25 * 60);
    setTimerMode('work');
    setIsTimerRunning(true);
  };

  const toggleTimer = () => {
    setIsTimerRunning(!isTimerRunning);
  };

  const stopTimer = () => {
    setIsTimerRunning(false);
    setActiveTimer(null);
    setTimerSeconds(25 * 60);
    setTimerMode('work');
  };

  const handleTimerComplete = () => {
    setIsTimerRunning(false);
    
    if (timerMode === 'work') {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Pomodoro Complete!', {
          body: 'Time for a break!',
          icon: '🎉'
        });
      }
      setTimerMode('break');
      setTimerSeconds(5 * 60);
    } else {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Break Complete!', {
          body: 'Time to get back to work!',
          icon: '💪'
        });
      }
      setTimerMode('work');
      setTimerSeconds(25 * 60);
    }
  };

  const toggleTimeTracking = (id: number) => {
    setTasks(tasks.map(task => {
      if (task.id === id) {
        if (task.isTracking) {
          const timeSpent = task.timeSpent + (Date.now() - (task.trackingStartTime || 0)) / 1000;
          return { ...task, isTracking: false, timeSpent, trackingStartTime: null };
        } else {
          return { ...task, isTracking: true, trackingStartTime: Date.now() };
        }
      }
      return task;
    }));
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatTimeSpent = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  };

  const handleDragStart = (task: Task) => {
    setDraggedTask(task);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (targetTask: Task) => {
    if (!draggedTask || draggedTask.id === targetTask.id) return;

    const draggedIndex = tasks.findIndex(t => t.id === draggedTask.id);
    const targetIndex = tasks.findIndex(t => t.id === targetTask.id);

    const newTasks = [...tasks];
    newTasks.splice(draggedIndex, 1);
    newTasks.splice(targetIndex, 0, draggedTask);

    setTasks(newTasks);
    setDraggedTask(null);
  };

  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case 'high': return 'bg-red-100 border-red-400 text-red-800';
      case 'medium': return 'bg-yellow-100 border-yellow-400 text-yellow-800';
      case 'low': return 'bg-green-100 border-green-400 text-green-800';
      default: return 'bg-gray-100 border-gray-400 text-gray-800';
    }
  };

  const getProjectColor = (projectId: number | null) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return 'gray';
    return project.color;
  };

  const isOverdue = (dueDate: string | null) => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date() && new Date(dueDate).toDateString() !== new Date().toDateString();
  };

  const isDueToday = (dueDate: string | null) => {
    if (!dueDate) return false;
    return new Date(dueDate).toDateString() === new Date().toDateString();
  };

  const filteredTasks = tasks
    .filter(task => {
      if (selectedProject !== 'all' && task.projectId !== selectedProject) return false;
      if (filter === 'active') return !task.completed;
      if (filter === 'completed') return task.completed;
      if (filter === 'today') return isDueToday(task.dueDate);
      if (filter === 'overdue') return isOverdue(task.dueDate);
      if (filter === 'pinned') return task.pinned;
      return true;
    })
    .sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return 0;
    });

  const getCalendarTasks = (): (CalendarDay | null)[] => {
    const today = new Date();
    const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1).getDay();
    
    const calendar: (CalendarDay | null)[] = [];
    for (let i = 0; i < firstDay; i++) {
      calendar.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = new Date(today.getFullYear(), today.getMonth(), day).toISOString().split('T')[0];
      const dayTasks = tasks.filter(t => t.dueDate && t.dueDate.startsWith(dateStr));
      calendar.push({ day, tasks: dayTasks });
    }
    return calendar;
  };

  const allTags = [...new Set(tasks.flatMap(t => t.tags))];

  const stats = {
    total: tasks.length,
    active: tasks.filter(t => !t.completed).length,
    completed: tasks.filter(t => t.completed).length,
    overdue: tasks.filter(t => isOverdue(t.dueDate) && !t.completed).length
  };

  const projectColors: Record<string, string> = {
    blue: 'bg-blue-500',
    green: 'bg-green-500',
    purple: 'bg-purple-500',
    pink: 'bg-pink-500',
    orange: 'bg-orange-500',
    red: 'bg-red-500',
    yellow: 'bg-yellow-500',
    indigo: 'bg-indigo-500'
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-500 to-red-500 p-4">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-3 bg-white rounded-2xl shadow-2xl p-6">
            <div className="mb-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-gray-800 flex items-center gap-2">
                  <Folder size={20} />
                  Projects
                </h3>
                <button
                  onClick={() => setShowProjectForm(!showProjectForm)}
                  className="text-orange-500 hover:text-orange-600"
                >
                  <Plus size={20} />
                </button>
              </div>

              {showProjectForm && (
                <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                  <input
                    type="text"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder="Project name"
                    className="w-full px-3 py-2 border rounded-lg mb-2 text-sm"
                  />
                  <div className="flex gap-2 mb-2">
                    {Object.keys(projectColors).map(color => (
                      <button
                        key={color}
                        onClick={() => setNewProjectColor(color)}
                        className={`w-6 h-6 rounded-full ${projectColors[color]} ${
                          newProjectColor === color ? 'ring-2 ring-gray-800' : ''
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    onClick={addProject}
                    className="w-full bg-orange-500 text-white py-2 rounded-lg text-sm hover:bg-orange-600"
                  >
                    Add Project
                  </button>
                </div>
              )}

              <button
                onClick={() => setSelectedProject('all')}
                className={`w-full text-left px-3 py-2 rounded-lg mb-1 ${
                  selectedProject === 'all' ? 'bg-orange-100 text-orange-700' : 'hover:bg-gray-100'
                }`}
              >
                All Tasks ({tasks.length})
              </button>

              {projects.map(project => (
                <div
                  key={project.id}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg mb-1 ${
                    selectedProject === project.id ? 'bg-orange-100' : 'hover:bg-gray-100'
                  }`}
                >
                  <button
                    onClick={() => setSelectedProject(project.id)}
                    className="flex items-center gap-2 flex-1 text-left"
                  >
                    <div className={`w-3 h-3 rounded-full ${projectColors[project.color]}`} />
                    <span className="text-sm">{project.name}</span>
                    <span className="text-xs text-gray-500">
                      ({tasks.filter(t => t.projectId === project.id).length})
                    </span>
                  </button>
                  <button
                    onClick={() => deleteProject(project.id)}
                    className="text-red-500 hover:text-red-700"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <div className="border-t pt-6">
              <h3 className="font-bold text-gray-800 flex items-center gap-2 mb-4">
                <Tag size={20} />
                Tags
              </h3>
              <div className="flex flex-wrap gap-2">
                {allTags.map(tag => (
                  <span
                    key={tag}
                    className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="border-t pt-6 mt-6">
              <div className="flex items-center gap-3 bg-gradient-to-r from-orange-100 to-red-100 rounded-lg px-4 py-3">
                <Flame className="text-orange-600" size={24} />
                <div>
                  <div className="text-2xl font-bold text-orange-700">{streak}</div>
                  <div className="text-xs text-orange-600">Day Streak</div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-span-9 bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-orange-600 to-red-600 p-6 text-white">
              <h1 className="text-3xl font-bold mb-2">Task Manager Pro</h1>
              <p className="text-orange-100">Complete productivity suite with projects, tags & subtasks</p>
            </div>

            <div className="p-6">
              <div className="mb-6">
                <div className="grid grid-cols-12 gap-3 mb-3">
                  <input
                    type="text"
                    value={newTask}
                    onChange={(e) => setNewTask(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addTask(e)}
                    placeholder="Add a new task..."
                    className="col-span-5 px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-orange-500"
                  />
                  <select
                    value={newProject}
                    onChange={(e) => setNewProject(e.target.value === '' ? '' : Number(e.target.value))}
                    className="col-span-2 px-3 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-orange-500 text-sm bg-white"
                  >
                    <option value="">📋 No Project</option>
                    {projects.length === 0 ? (
                      <option disabled>Create a project first →</option>
                    ) : (
                      projects.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))
                    )}
                  </select>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as 'low' | 'medium' | 'high')}
                    className="col-span-2 px-3 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-orange-500 text-sm"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="col-span-2 px-3 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-orange-500 text-sm"
                  />
                  <button
                    onClick={addTask}
                    className="col-span-1 bg-gradient-to-r from-orange-500 to-red-500 text-white px-4 py-3 rounded-lg font-semibold hover:from-orange-600 hover:to-red-600 transition-all flex items-center justify-center"
                  >
                    <Plus size={20} />
                  </button>
                </div>
                <div className="grid grid-cols-12 gap-3">
                  <input
                    type="text"
                    value={newTags}
                    onChange={(e) => setNewTags(e.target.value)}
                    placeholder="Tags (comma-separated)"
                    className="col-span-5 px-4 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-orange-500 text-sm"
                  />
                  <select
                    value={newRecurrence}
                    onChange={(e) => setNewRecurrence(e.target.value as 'none' | 'daily' | 'weekly' | 'monthly')}
                    className="col-span-3 px-3 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-orange-500 text-sm"
                  >
                    <option value="none">No Recurrence</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-4 mb-6">
                <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4 border border-blue-200">
                  <div className="text-2xl font-bold text-blue-700">{stats.total}</div>
                  <div className="text-sm text-blue-600">Total</div>
                </div>
                <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-4 border border-green-200">
                  <div className="text-2xl font-bold text-green-700">{stats.active}</div>
                  <div className="text-sm text-green-600">Active</div>
                </div>
                <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-4 border border-purple-200">
                  <div className="text-2xl font-bold text-purple-700">{stats.completed}</div>
                  <div className="text-sm text-purple-600">Completed</div>
                </div>
                <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-lg p-4 border border-red-200">
                  <div className="text-2xl font-bold text-red-700">{stats.overdue}</div>
                  <div className="text-sm text-red-600">Overdue</div>
                </div>
              </div>

              <div className="flex gap-2 mb-6">
                <button
                  onClick={() => setView('list')}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    view === 'list'
                      ? 'bg-orange-500 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  List
                </button>
                <button
                  onClick={() => setView('calendar')}
                  className={`px-4 py-2 rounded-lg font-medium transition-all flex items-center gap-2 ${
                    view === 'calendar'
                      ? 'bg-orange-500 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  <Calendar size={16} />
                  Calendar
                </button>
              </div>

              {view === 'list' && (
                <>
                  <div className="flex gap-2 mb-6 flex-wrap">
                    <button
                      onClick={() => setFilter('all')}
                      className={`px-4 py-2 rounded-lg font-medium transition-all ${
                        filter === 'all'
                          ? 'bg-orange-500 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      All
                    </button>
                    <button
                      onClick={() => setFilter('active')}
                      className={`px-4 py-2 rounded-lg font-medium transition-all ${
                        filter === 'active'
                          ? 'bg-orange-500 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Active
                    </button>
                    <button
                      onClick={() => setFilter('completed')}
                      className={`px-4 py-2 rounded-lg font-medium transition-all ${
                        filter === 'completed'
                          ? 'bg-orange-500 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Completed
                    </button>
                    <button
                      onClick={() => setFilter('pinned')}
                      className={`px-4 py-2 rounded-lg font-medium transition-all flex items-center gap-2 ${
                        filter === 'pinned'
                          ? 'bg-orange-500 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      <Pin size={16} />
                      Pinned
                    </button>
                    <button
                      onClick={() => setFilter('today')}
                      className={`px-4 py-2 rounded-lg font-medium transition-all ${
                        filter === 'today'
                          ? 'bg-orange-500 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Today
                    </button>
                    <button
                      onClick={() => setFilter('overdue')}
                      className={`px-4 py-2 rounded-lg font-medium transition-all ${
                        filter === 'overdue'
                          ? 'bg-orange-500 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Overdue
                    </button>
                  </div>

                  <div className="space-y-3">
                    {filteredTasks.length === 0 ? (
                      <div className="text-center py-12 text-gray-400">
                        <p className="text-lg">No tasks found. Add one to get started!</p>
                      </div>
                    ) : (
                      filteredTasks.map((task) => (
                        <div key={task.id}>
                          <div
                            draggable
                            onDragStart={() => handleDragStart(task)}
                            onDragOver={handleDragOver}
                            onDrop={() => handleDrop(task)}
                            className={`flex items-center gap-3 p-4 border-2 rounded-lg cursor-move transition-all hover:shadow-md ${
                              task.completed ? 'bg-gray-50 opacity-60' : 'bg-white'
                            } ${getPriorityColor(task.priority)} ${
                              isOverdue(task.dueDate) && !task.completed ? 'border-red-500 border-4' : ''
                            } ${task.pinned ? 'ring-2 ring-yellow-400' : ''}`}
                          >
                            <GripVertical size={20} className="text-gray-400 flex-shrink-0" />
                            
                            <button
                              onClick={() => toggleComplete(task.id)}
                              className={`w-6 h-6 rounded border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                                task.completed
                                  ? 'bg-green-500 border-green-500'
                                  : 'border-gray-300 hover:border-green-500'
                              }`}
                            >
                              {task.completed && <Check size={16} className="text-white" />}
                            </button>

                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`${
                                    task.completed ? 'line-through text-gray-500' : 'text-gray-800'
                                  }`}
                                >
                                  {task.text}
                                </span>
                                {task.subtasks.length > 0 && (
                                  <button
                                    onClick={() => toggleExpanded(task.id)}
                                    className="text-gray-500 hover:text-gray-700"
                                  >
                                    {expandedTasks.includes(task.id) ? 
                                      <ChevronDown size={16} /> : <ChevronRight size={16} />
                                    }
                                  </button>
                                )}
                              </div>
                              <div className="flex gap-3 mt-1 text-xs flex-wrap">
                                {task.projectId && (
                                  <span className="flex items-center gap-1">
                                    <div className={`w-2 h-2 rounded-full ${projectColors[getProjectColor(task.projectId)]}`} />
                                    <span className="text-gray-600">
                                      {projects.find(p => p.id === task.projectId)?.name}
                                    </span>
                                  </span>
                                )}
                                {task.dueDate && (
                                  <span className={`flex items-center gap-1 ${
                                    isOverdue(task.dueDate) ? 'text-red-600 font-bold' :
                                    isDueToday(task.dueDate) ? 'text-orange-600 font-bold' :
                                    'text-gray-500'
                                  }`}>
                                    <Calendar size={12} />
                                    {new Date(task.dueDate).toLocaleDateString()}
                                  </span>
                                )}
                                {task.recurrence !== 'none' && (
                                  <span className="flex items-center gap-1 text-purple-600">
                                    <Repeat size={12} />
                                    {task.recurrence}
                                  </span>
                                )}
                                {task.timeSpent > 0 && (
                                  <span className="flex items-center gap-1 text-blue-600">
                                    <Clock size={12} />
                                    {formatTimeSpent(task.timeSpent)}
                                  </span>
                                )}
                                {task.tags.map(tag => (
                                  <span key={tag} className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded">
                                    #{tag}
                                  </span>
                                ))}
                                {task.subtasks.length > 0 && (
                                  <span className="text-gray-500">
                                    {task.subtasks.filter(st => st.completed).length}/{task.subtasks.length} subtasks
                                  </span>
                                )}
                              </div>
                            </div>

                            <span className="text-xs font-semibold uppercase px-2 py-1 rounded">
                              {task.priority}
                            </span>

                            <button
                              onClick={() => togglePin(task.id)}
                              className={`p-2 rounded transition-all ${
                                task.pinned
                                  ? 'text-yellow-600 bg-yellow-50'
                                  : 'text-gray-400 hover:bg-gray-100'
                              }`}
                              title="Pin task"
                            >
                              <Pin size={18} />
                            </button>

                            {task.dueDate && !task.completed && (
                              <button
                                onClick={() => {
                                  setTasks(tasks.map(t =>
                                    t.id === task.id ? { ...t, reminderEnabled: !t.reminderEnabled } : t
                                  ));
                                }}
                                className={`p-2 rounded transition-all ${
                                  task.reminderEnabled
                                    ? 'text-orange-600 bg-orange-50'
                                    : 'text-gray-400 hover:bg-gray-100'
                                }`}
                                title="Toggle reminder"
                              >
                                <Bell size={18} />
                              </button>
                            )}

                            <button
                              onClick={() => toggleTimeTracking(task.id)}
                              className={`p-2 rounded transition-all ${
                                task.isTracking
                                  ? 'text-red-600 bg-red-50'
                                  : 'text-blue-600 hover:bg-blue-50'
                              }`}
                              title="Track time"
                            >
                              <Clock size={18} />
                            </button>

                            <button
                              onClick={() => startPomodoro(task.id)}
                              disabled={activeTimer !== null}
                              className="p-2 rounded text-purple-600 hover:bg-purple-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                              title="Start Pomodoro"
                            >
                              <Timer size={18} />
                            </button>

                            <button
                              onClick={() => deleteTask(task.id)}
                              className="text-red-500 hover:text-red-700 hover:bg-red-50 p-2 rounded transition-all"
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>

                          {expandedTasks.includes(task.id) && (
                            <div className="ml-12 mt-2 space-y-2">
                              {task.subtasks.map(subtask => (
                                <div key={subtask.id} className="flex items-center gap-2 p-2 bg-gray-50 rounded">
                                  <button
                                    onClick={() => toggleSubtask(task.id, subtask.id)}
                                    className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                                      subtask.completed
                                        ? 'bg-green-500 border-green-500'
                                        : 'border-gray-300'
                                    }`}
                                  >
                                    {subtask.completed && <Check size={12} className="text-white" />}
                                  </button>
                                  <span className={`flex-1 text-sm ${subtask.completed ? 'line-through text-gray-500' : ''}`}>
                                    {subtask.text}
                                  </span>
                                  <button
                                    onClick={() => deleteSubtask(task.id, subtask.id)}
                                    className="text-red-500 hover:text-red-700"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              ))}
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  placeholder="Add subtask..."
                                  className="flex-1 px-3 py-2 border rounded-lg text-sm"
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && (e.target as HTMLInputElement).value.trim()) {
                                      addSubtask(task.id, (e.target as HTMLInputElement).value);
                                      (e.target as HTMLInputElement).value = '';
                                    }
                                  }}
                                />
                              </div>
                            </div>
                          )}

                          {activeTimer === task.id && (
                            <div className="mt-2 p-4 bg-purple-50 border-2 border-purple-300 rounded-lg ml-12">
                              <div className="flex items-center justify-between">
                                <div>
                                  <div className="text-sm font-semibold text-purple-700 uppercase">
                                    {timerMode === 'work' ? '🍅 Work Time' : '☕ Break Time'}
                                  </div>
                                  <div className="text-3xl font-bold text-purple-900 mt-1">
                                    {formatTime(timerSeconds)}
                                  </div>
                                </div>
                                <div className="flex gap-2">
                                  <button
                                    onClick={toggleTimer}
                                    className="p-3 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition-all"
                                  >
                                    {isTimerRunning ? <Pause size={20} /> : <Play size={20} />}
                                  </button>
                                  <button
                                    onClick={stopTimer}
                                    className="p-3 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-all"
                                  >
                                    <Square size={20} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}

              {view === 'calendar' && (
                <div className="bg-white rounded-lg border-2 border-gray-200 p-4">
                  <div className="text-center mb-4">
                    <h3 className="text-xl font-bold text-gray-800">
                      {new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </h3>
                  </div>
                  <div className="grid grid-cols-7 gap-2">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                      <div key={day} className="text-center font-bold text-gray-600 text-sm py-2">
                        {day}
                      </div>
                    ))}
                    {getCalendarTasks().map((item, idx) => (
                      <div
                        key={idx}
                        className={`min-h-24 p-2 border rounded-lg ${
                          item
                            ? item.day === new Date().getDate()
                              ? 'bg-orange-100 border-orange-400'
                              : 'bg-gray-50 border-gray-200'
                            : 'bg-transparent border-transparent'
                        }`}
                      >
                        {item && (
                          <>
                            <div className="font-bold text-gray-700 mb-1">{item.day}</div>
                            {item.tasks.map(task => (
                              <div
                                key={task.id}
                                className={`text-xs p-1 mb-1 rounded truncate ${
                                  task.completed
                                    ? 'bg-green-200 text-green-800'
                                    : isOverdue(task.dueDate)
                                    ? 'bg-red-200 text-red-800'
                                    : 'bg-blue-200 text-blue-800'
                                }`}
                                title={task.text}
                              >
                                {task.text}
                              </div>
                            ))}
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <p className="text-center text-white text-sm mt-4 opacity-80">
          📁 Projects • 🏷️ Tags • 🔗 Subtasks • 🔄 Recurring • 📌 Pinned • 🍅 Pomodoro • ⏱️ Time Tracking
        </p>
      </div>
    </div>
  );
};

export default TaskManager;