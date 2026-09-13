import { Component, OnInit } from '@angular/core';
import { CdkDragDrop, moveItemInArray, transferArrayItem } from '@angular/cdk/drag-drop';
import { HttpClient } from '@angular/common/http';
import { Task, TaskAttachment } from '../models/task.model';
import { User } from '../models/user.model';
import { Router } from '@angular/router';

interface Column {
  id: string;
  title: string;
  tasks: Task[];
  colorClass: string;
  filterPriority?: string;
  filterMonth?: string;
  filterOverdue?: boolean;
  showFilterMenu?: boolean;
}

interface ColumnDashboardStat {
  id: string;
  title: string;
  colorClass: string;
  taskCount: number;
  progress: number;
}

export interface AppNotification {
  id: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info' | 'overdue';
  isPersistent: boolean;
  taskId?: string; // Optional reference to stop repeating overdue notices
}

@Component({
  selector: 'app-board',
  templateUrl: './board.component.html',
  styleUrls: ['./board.component.css']
})
export class BoardComponent implements OnInit {
  private readonly mockApiBase = 'https://httpbin.org';
  private readonly maxAttachmentSizeBytes = 5 * 1024 * 1024;
  private readonly allowedAttachmentMimeTypes = [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ];
  readonly attachmentAccept = 'image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt';

  columns: Column[] = [];

  searchTerm: string = '';
  isDarkMode: boolean = false;
  showOnlyOverdueTasks: boolean = false;

  showAddModal: boolean = false;
  showDeleteModal: boolean = false;
  showAddColumnModal: boolean = false;
  showDeleteColumnModal: boolean = false;
  showEditColumnModal: boolean = false;
  showEditProfileModal: boolean = false;
  showLogoutModal: boolean = false;

  currentTask: Task | null = null;
  currentColumnId: string = ''; // For adding tasks to a specific column
  currentColumnToDeleteId: string = ''; // For deleting a column
  currentColumnToEditId: string = ''; // For editing a column

  // New Column Data
  newColumnTitle: string = '';
  editColumnTitle: string = '';

  // Notifications
  notifications: AppNotification[] = [];
  dismissedNotifIds: Set<string> = new Set();

  newTask: Partial<Task> = {
    title: '',
    description: '',
    priority: 'medium',
    dueDate: ''
  };

  // Celebration Animation
  showCelebration: boolean = false;
  celebrationX: number = 0;
  celebrationY: number = 0;
  lastCelebrationTime: number = 0;
  confettiArray: number[] = Array.from({ length: 75 }, (_, i) => i);

  currentUser: User | null = null;
  showProfileDropdown: boolean = false;
  editUserObj: User = { email: '', username: '', role: '', avatar: '' };
  readonly avatarOptions = [
    { value: '🧑‍💻', label: 'Developer' },
    { value: '👩‍🎨', label: 'Artist' },
    { value: '🧠', label: 'Strategist' },
    { value: '🧑‍🎓', label: 'Student' },
    { value: '🦸', label: 'Hero' },
    { value: '🥷', label: 'Ninja' },
    { value: '👨‍🚀', label: 'Astronaut' },
    { value: '👑', label: 'Royal' },
    { value: '👨‍🍳', label: 'Chef' }
  ];
  private readonly legacyAvatarMap: Record<string, string> = {
    'avatar1.png': '🧑‍💻',
    'avatar2.png': '👩‍🎨',
    'avatar3.png': '🧑‍🎓',
    'avatar4.png': '🦸',
    'explorer': '🧑‍💻',
    'creator': '👩‍🎨',
    'strategist': '🧠',
    'scholar': '🧑‍🎓',
    'innovator': '👩‍🔬',
    'mentor': '🧑‍🏫'
  };

  constructor(private router: Router, private http: HttpClient) { }

  ngOnInit(): void {
    const storedTheme = localStorage.getItem('isDarkMode');
    this.isDarkMode = storedTheme === 'true';
    this.loadTasks();
    this.checkDeadlines();
    this.fetchTasksFromMockApi();
  }

  toggleTheme() {
    this.isDarkMode = !this.isDarkMode;
    localStorage.setItem('isDarkMode', this.isDarkMode ? 'true' : 'false');
  }

  // ── Add Task ──────────────────────────────────
  openAddModal(columnId: string) {
    this.currentColumnId = columnId;
    this.newTask = { title: '', description: '', priority: 'medium', dueDate: '' };
    this.showAddModal = true;
  }

  confirmAddTask() {
    if (!this.newTask.title?.trim()) return;

    const today = new Date();
    const dateStr = today.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

    const task: Task = {
      id: Date.now().toString(),
      title: this.newTask.title!.trim(),
      description: this.newTask.description || '',
      status: this.currentColumnId,
      priority: this.newTask.priority as 'low' | 'medium' | 'high',
      dueDate: this.newTask.dueDate || '',
      createdDate: dateStr,
      isEditing: false,
      attachments: []
    };

    const payload = {
      taskName: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate
    };

    this.http.post(`${this.mockApiBase}/post`, payload, { observe: 'response' }).subscribe({
      next: (response) => {
        if (response.status === 200) {
          const column = this.columns.find(c => c.id === this.currentColumnId);
          if (column) {
            column.tasks.push(task);
            this.saveData();
          }
          this.showNotification('Task added successfully (Mock API 200).', 'success', 3000);
          this.closeModals();
          return;
        }

        this.showNotification(`Mock API returned ${response.status}. Task not added.`, 'error', 4000);
      },
      error: () => {
        this.showNotification('Mock API request failed. Task not added.', 'error', 4000);
      }
    });
  }

  // ── Edit Task ─────────────────────────────────
  startEdit(task: Task) {
    task.isEditing = true;
  }

  saveInlineTask(task: Task) {
    const payload = {
      taskId: task.id,
      taskName: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate
    };

    this.http.put(`${this.mockApiBase}/put`, payload, { observe: 'response' }).subscribe({
      next: (response) => {
        if (response.status === 200) {
          task.isEditing = false;
          this.saveData();
          this.showNotification('Task updated successfully (Mock API 200).', 'success', 3000);
          return;
        }
        this.showNotification(`Mock API returned ${response.status}. Task not updated.`, 'error', 4000);
      },
      error: () => {
        this.showNotification('Mock API PUT failed. Task not updated.', 'error', 4000);
      }
    });
  }

  // ── Delete Task ───────────────────────────────
  openDeleteModal(task: Task) {
    this.currentTask = task;
    this.showDeleteModal = true;
  }

  confirmDelete() {
    if (!this.currentTask) return;

    const taskToDelete = this.currentTask;
    this.http.delete(`${this.mockApiBase}/delete?taskId=${encodeURIComponent(taskToDelete.id)}`, { observe: 'response' }).subscribe({
      next: (response) => {
        if (response.status === 200) {
          this.columns.forEach(col => {
            col.tasks = col.tasks.filter(t => t.id !== taskToDelete.id);
          });
          this.saveData();
          this.showNotification('Task deleted successfully (Mock API 200).', 'success', 3000);
          this.closeModals();
          return;
        }
        this.showNotification(`Mock API returned ${response.status}. Task not deleted.`, 'error', 4000);
      },
      error: () => {
        this.showNotification('Mock API DELETE failed. Task not deleted.', 'error', 4000);
      }
    });
  }

  closeModals() {
    this.showAddModal = false;
    this.showDeleteModal = false;
    this.showAddColumnModal = false;
    this.showDeleteColumnModal = false;
    this.showEditColumnModal = false;
    this.showEditProfileModal = false;
    this.showLogoutModal = false;
    this.columns.forEach(c => c.showFilterMenu = false);
    this.currentTask = null;
    this.newColumnTitle = '';
    this.editColumnTitle = '';
    this.currentColumnToDeleteId = '';
    this.currentColumnToEditId = '';
  }

  // ── Column Management ─────────────────────────
  addColumn() {
    if (!this.newColumnTitle?.trim()) return;

    const newId = this.newColumnTitle.trim().toLowerCase().replace(/\s+/g, '-');

    // Check if column already exists
    const newTitle = this.newColumnTitle.trim().toLowerCase();
    if (this.columns.some(c => c.id === newId || c.title.trim().toLowerCase() === newTitle)) {
      this.showNotification('A column with this name already exists.', 'error', 4000);
      return;
    }

    const newCol: Column = {
      id: newId,
      title: this.newColumnTitle.trim(),
      tasks: [],
      colorClass: 'dot-purple', // Default color for new columns
      filterPriority: 'all',
      filterMonth: 'all',
      filterOverdue: false,
      showFilterMenu: false
    };

    const payload = {
      columnId: newCol.id,
      columnTitle: newCol.title,
      colorClass: newCol.colorClass
    };

    this.http.post(`${this.mockApiBase}/post`, payload, { observe: 'response' }).subscribe({
      next: (response) => {
        if (response.status === 200) {
          this.columns.push(newCol);
          this.saveData();
          this.showNotification('Column added successfully (Mock API 200).', 'success', 3000);
          this.closeModals();
          return;
        }
        this.showNotification(`Mock API returned ${response.status}. Column not added.`, 'error', 4000);
      },
      error: () => {
        this.showNotification('Mock API request failed. Column not added.', 'error', 4000);
      }
    });
  }

  openEditColumnModal(columnId?: string) {
    const targetId = columnId || this.columns[0]?.id || '';
    if (!targetId) {
      this.showNotification('No columns available to edit.', 'warning', 3000);
      return;
    }

    const col = this.columns.find(c => c.id === targetId);
    if (!col) return;

    this.currentColumnToEditId = targetId;
    this.editColumnTitle = col.title;
    this.showEditColumnModal = true;
  }

  onEditColumnTargetChange(columnId: string) {
    this.currentColumnToEditId = columnId;
    const col = this.columns.find(c => c.id === columnId);
    this.editColumnTitle = col?.title || '';
  }

  confirmEditColumn() {
    if (!this.currentColumnToEditId || !this.editColumnTitle?.trim()) return;

    const targetColumn = this.columns.find(c => c.id === this.currentColumnToEditId);
    if (!targetColumn) return;

    const nextTitle = this.editColumnTitle.trim();
    const duplicateTitle = this.columns.some(c =>
      c.id !== this.currentColumnToEditId && c.title.trim().toLowerCase() === nextTitle.toLowerCase()
    );
    if (duplicateTitle) {
      this.showNotification('A column with this name already exists.', 'error', 4000);
      return;
    }

    const payload = {
      columnId: targetColumn.id,
      oldTitle: targetColumn.title,
      newTitle: nextTitle
    };

    this.http.put(`${this.mockApiBase}/put`, payload, { observe: 'response' }).subscribe({
      next: (response) => {
        if (response.status === 200) {
          targetColumn.title = nextTitle;
          this.saveData();
          this.showNotification('Column updated successfully (Mock API 200).', 'success', 3000);
          this.closeModals();
          return;
        }
        this.showNotification(`Mock API returned ${response.status}. Column not updated.`, 'error', 4000);
      },
      error: () => {
        this.showNotification('Mock API PUT failed. Column not updated.', 'error', 4000);
      }
    });
  }

  deleteColumn(columnId: string) {
    if (columnId === 'todo' || columnId === 'in-progress' || columnId === 'done') {
      this.showNotification('Default columns cannot be deleted.', 'warning', 3000);
      return;
    }
    this.currentColumnToDeleteId = columnId;
    this.showDeleteColumnModal = true;
  }

  confirmDeleteColumn() {
    if (this.currentColumnToDeleteId) {
      this.columns = this.columns.filter(c => c.id !== this.currentColumnToDeleteId);
      this.saveData();
      this.showNotification('Column deleted', 'error', 3000);
    }
    this.closeModals();
  }

  getColumnTitle(id: string): string {
    const col = this.columns.find(c => c.id === id);
    return col ? col.title : '';
  }

  // ── Drag & Drop ───────────────────────────────
  // IMPORTANT: We always use the real arrays (todo/inProgress/done) for drag,
  // NOT the filtered getters — this prevents index mismatch bugs.
  drop(event: CdkDragDrop<Task[]>) {
    if (event.previousContainer === event.container) {
      moveItemInArray(
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );
    } else {
      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );

      const newStatus = event.container.id;
      const task = event.container.data[event.currentIndex];
      if (task) {
        task.status = newStatus;
        const colTitle = this.getColumnTitle(newStatus) || 'another column';

        if (newStatus === 'done') {
          task.completedDate = this.getTodayYmd();
          this.triggerCelebration(event.event as MouseEvent, event);
        } else {
          this.showNotification(`Task "${task.title}" moved to ${colTitle} successfully!`, 'success', 3000);
        }
      }
    }
    this.saveData();
  }

  private getTodayYmd(): string {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // ── Celebration Animation ───────────────────────
  triggerCelebration(e: MouseEvent | TouchEvent, event?: CdkDragDrop<Task[]>) {
    const now = Date.now();
    if (now - this.lastCelebrationTime < 1500) return;
    this.lastCelebrationTime = now;

    if (event && event.dropPoint) {
      this.celebrationX = event.dropPoint.x;
      this.celebrationY = event.dropPoint.y;
    } else if (e instanceof MouseEvent) {
      this.celebrationX = e.clientX;
      this.celebrationY = e.clientY;
    } else if (e && e.changedTouches && e.changedTouches.length > 0) {
      this.celebrationX = e.changedTouches[0].clientX;
      this.celebrationY = e.changedTouches[0].clientY;
    } else {
      this.celebrationX = window.innerWidth / 2;
      this.celebrationY = window.innerHeight / 2;
    }

    this.showCelebration = true;

    setTimeout(() => {
      this.showCelebration = false;
    }, 1500);
  }

  getConfettiStyle(i: number): { [property: string]: string } {
    const colors = ['#a855f7', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#ffffff'];
    const color = colors[i % colors.length];

    const angle = Math.random() * Math.PI * 2;
    const velocity = 80 + Math.random() * 150;

    const tx = Math.cos(angle) * velocity;
    const ty = Math.sin(angle) * velocity - 40;

    const duration = 0.8 + Math.random() * 0.6;
    const delay = Math.random() * 0.2;

    const rot = Math.random() * 720;
    const scale = 0.6 + Math.random() * 1.4;

    return {
      'background-color': color,
      '--tx': `${tx}px`,
      '--ty': `${ty}px`,
      '--r': `${rot}deg`,
      '--s': `${scale}`,
      'animation-duration': `${duration}s`,
      'animation-delay': `${delay}s`
    };
  }


  // ── Persistence ───────────────────────────────
  saveData() {
    const email = this.currentUser?.email || 'default';
    localStorage.setItem(`boardData_${email}`, JSON.stringify(this.columns));
  }

  loadTasks() {
    const userStr = localStorage.getItem('currentUser');
    if (userStr) {
      this.currentUser = JSON.parse(userStr) as User;
      this.currentUser.avatar = this.normalizeAvatarValue(this.currentUser.avatar);
    }
    const email = this.currentUser?.email || 'default';
    const savedData = localStorage.getItem(`boardData_${email}`);

    if (savedData) {
      this.columns = JSON.parse(savedData);
      this.ensureDefaultColumnsAndOrder();
      this.ensureTaskAttachments();
    } else {
      this.columns = [
        { id: 'todo', title: 'To Do', tasks: [], colorClass: 'dot-blue', filterPriority: 'all', filterMonth: 'all', filterOverdue: false, showFilterMenu: false },
        { id: 'in-progress', title: 'In Progress', tasks: [], colorClass: 'dot-yellow', filterPriority: 'all', filterMonth: 'all', filterOverdue: false, showFilterMenu: false },
        { id: 'done', title: 'Done', tasks: [], colorClass: 'dot-green', filterPriority: 'all', filterMonth: 'all', filterOverdue: false, showFilterMenu: false }
      ];
      this.ensureDefaultColumnsAndOrder();
      this.ensureTaskAttachments();
      this.saveData();
    }
  }

  private ensureDefaultColumnsAndOrder() {
    const defaults: Column[] = [
      { id: 'todo', title: 'To Do', tasks: [], colorClass: 'dot-blue', filterPriority: 'all', filterMonth: 'all', filterOverdue: false, showFilterMenu: false },
      { id: 'in-progress', title: 'In Progress', tasks: [], colorClass: 'dot-yellow', filterPriority: 'all', filterMonth: 'all', filterOverdue: false, showFilterMenu: false },
      { id: 'done', title: 'Done', tasks: [], colorClass: 'dot-green', filterPriority: 'all', filterMonth: 'all', filterOverdue: false, showFilterMenu: false }
    ];

    for (const defCol of defaults) {
      if (!this.columns.some(c => c.id === defCol.id)) {
        this.columns.push(defCol);
      }
    }
  }

  private ensureTaskAttachments() {
    this.columns.forEach(col => {
      col.tasks.forEach(task => {
        if (!task.attachments) {
          task.attachments = [];
        }
      });
    });
  }

  private fetchTasksFromMockApi() {
    this.http.get(`${this.mockApiBase}/get?resource=tasks`, { observe: 'response' }).subscribe({
      next: (response) => {
        if (response.status !== 200) {
          this.showNotification(`Mock API GET returned ${response.status}.`, 'warning', 3000);
        }
      },
      error: () => {
        this.showNotification('Mock API GET failed.', 'warning', 3000);
      }
    });
  }

  // ── Notifications ───────────────────────────────

  showNotification(message: string, type: AppNotification['type'], durationMs: number = 0) {
    const id = Date.now().toString() + Math.random().toString(36).substr(2, 5);
    const notif: AppNotification = {
      id,
      message,
      type,
      isPersistent: durationMs === 0
    };

    this.notifications.push(notif);

    if (durationMs > 0) {
      setTimeout(() => {
        this.notifications = this.notifications.filter(n => n.id !== id);
      }, durationMs);
    }
  }

  checkDeadlines() {
    this.notifications = this.notifications.filter(n => !n.isPersistent);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const activeColumns = this.columns.filter(c => c.id !== 'done');

    activeColumns.forEach(col => {
      col.tasks.forEach(task => {
        if (!task.dueDate) return;

        const dateParts = task.dueDate.split('-');
        if (dateParts.length !== 3) return;

        const dueDate = new Date(Number(dateParts[0]), Number(dateParts[1]) - 1, Number(dateParts[2]));
        dueDate.setHours(0, 0, 0, 0);

        const diffTime = dueDate.getTime() - today.getTime();
        const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
          const warningId = task.id + '_overdue';
          if (!this.dismissedNotifIds.has(warningId)) {
            this.notifications.push({
              id: warningId,
              taskId: warningId,
              message: `Task "${task.title}" is overdue by ${Math.abs(diffDays)} day(s)!`,
              type: 'overdue',
              isPersistent: true
            });
          }
        } else if (diffDays <= 3) {
          const warningId = task.id + '_warning';
          if (!this.dismissedNotifIds.has(warningId)) {
            this.notifications.push({
              id: warningId,
              taskId: warningId,
              message: `Task "${task.title}" is due in ${diffDays} day${diffDays === 1 ? '' : 's'}.`,
              type: 'warning',
              isPersistent: true
            });
          }
        }
      });
    });
  }

  dismissNotification(index: number) {
    const notif = this.notifications[index];
    if (notif && notif.taskId) {
      this.dismissedNotifIds.add(notif.taskId);
    }
    this.notifications.splice(index, 1);
  }

  // ── Filter helper ─────────────────────────────
  filterTasks(col: Column): Task[] {
    let tasks = col.tasks;

    if (this.searchTerm) {
      tasks = tasks.filter(t => t.title.toLowerCase().includes(this.searchTerm.toLowerCase()));
    }

    if (col.filterPriority && col.filterPriority !== 'all') {
      tasks = tasks.filter(t => t.priority === col.filterPriority);
    }

    if (col.filterMonth && col.filterMonth !== 'all') {
      tasks = tasks.filter(t => {
        if (!t.dueDate) return false;
        const dateParts = t.dueDate.split('-');
        if (dateParts.length >= 2) {
          const taskMonth = dateParts[1];
          return taskMonth === col.filterMonth;
        }
        return false;
      });
    }

    if (col.filterOverdue) {
      tasks = tasks.filter(t => this.getDueDateStatus(t.dueDate) === 'deadline-overdue');
    }

    if (this.showOnlyOverdueTasks) {
      tasks = tasks.filter(t => this.getDueDateStatus(t.dueDate) === 'deadline-overdue');
    }

    return tasks;
  }

  toggleFilterMenu(col: Column, event: Event) {
    event.stopPropagation();
    this.columns.forEach(c => {
      if (c.id !== col.id) c.showFilterMenu = false;
    });
    col.showFilterMenu = !col.showFilterMenu;
  }

  clearFilters(col: Column) {
    col.filterPriority = 'all';
    col.filterMonth = 'all';
    col.filterOverdue = false;
    this.saveData();
  }

  getDueDateStatus(dueDate: string | undefined): 'deadline-normal' | 'deadline-near' | 'deadline-overdue' {
    if (!dueDate) return 'deadline-normal';

    const dateParts = dueDate.split('-');
    if (dateParts.length !== 3) return 'deadline-normal';

    const due = new Date(Number(dateParts[0]), Number(dateParts[1]) - 1, Number(dateParts[2]));
    due.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return 'deadline-overdue';
    } else if (diffDays <= 3) {
      return 'deadline-near';
    } else {
      return 'deadline-normal';
    }
  }

  trackByTaskId(index: number, task: Task): string {
    return task.id;
  }

  trackByAttachmentId(_: number, att: TaskAttachment): string {
    return att.id;
  }

  isImageAttachment(att: TaskAttachment): boolean {
    return att.mimeType.startsWith('image/');
  }

  triggerFileInput(inputId: string, event?: Event) {
    if (event) {
      event.stopPropagation();
    }
    const el = document.getElementById(inputId) as HTMLInputElement | null;
    if (el) {
      el.click();
    }
  }

  onAttachmentSelected(task: Task, event: Event) {
    const input = event.target as HTMLInputElement | null;
    if (!input?.files || input.files.length === 0) return;

    const files = Array.from(input.files);
    input.value = '';

    files.forEach(file => {
      if (file.size > this.maxAttachmentSizeBytes) {
        this.showNotification(`"${file.name}" is larger than 5MB.`, 'error', 4000);
        return;
      }

      if (!this.allowedAttachmentMimeTypes.includes(file.type)) {
        this.showNotification(`"${file.name}" type is not allowed.`, 'error', 4000);
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const url = typeof reader.result === 'string' ? reader.result : '';
        if (!url) {
          this.showNotification(`Failed to read "${file.name}".`, 'error', 4000);
          return;
        }

        const attachment: TaskAttachment = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          url,
          mimeType: file.type,
          size: file.size,
          uploadedAt: new Date().toISOString()
        };

        if (!task.attachments) {
          task.attachments = [];
        }
        task.attachments.unshift(attachment);
        this.saveData();
        this.showNotification(`Attachment "${file.name}" added.`, 'success', 2500);
      };
      reader.onerror = () => {
        this.showNotification(`Failed to read "${file.name}".`, 'error', 4000);
      };
      reader.readAsDataURL(file);
    });
  }

  removeAttachment(task: Task, attachmentId: string) {
    if (!task.attachments) return;
    task.attachments = task.attachments.filter(att => att.id !== attachmentId);
    this.saveData();
  }

  logout() {
    this.showProfileDropdown = false;
    this.showLogoutModal = true;
  }

  confirmLogout() {
    this.showLogoutModal = false;
    localStorage.removeItem('currentUser');
    this.router.navigate(['/login']);
  }

  editProfile() {
    this.showProfileDropdown = false;
    if (!this.currentUser) return;
    this.editUserObj = {
      ...this.currentUser,
      avatar: this.normalizeAvatarValue(this.currentUser.avatar)
    };
    this.showEditProfileModal = true;
  }

  openDashboardPage() {
    this.showProfileDropdown = false;
    this.router.navigate(['/dashboard']);
  }

  saveProfile() {
    if (!this.editUserObj.username?.trim()) {
      this.showNotification('Username cannot be empty.', 'error', 3000);
      return;
    }

    this.editUserObj.avatar = this.normalizeAvatarValue(this.editUserObj.avatar);

    const rawUsers = localStorage.getItem('users');
    let users: User[] = rawUsers ? JSON.parse(rawUsers) as User[] : [];

    if (!this.currentUser) return;

    const existing = users.find((u: User) => u.username === this.editUserObj.username && u.email !== this.currentUser!.email);
    if (existing) {
      this.showNotification('Username already taken.', 'error', 3000);
      return;
    }

    const idx = users.findIndex((u: User) => u.email === this.currentUser!.email);
    if (idx !== -1) {
      users[idx] = { ...users[idx], ...this.editUserObj };
      localStorage.setItem('users', JSON.stringify(users));
    }

    this.currentUser = { ...this.currentUser, ...this.editUserObj };
    localStorage.setItem('currentUser', JSON.stringify(this.currentUser));

    this.showEditProfileModal = false;
    this.showNotification('Profile updated successfully!', 'success', 3000);
  }

  getAvatarGlyph(avatar: string | undefined): string {
    return this.normalizeAvatarValue(avatar);
  }

  private normalizeAvatarValue(avatar: string | undefined): string {
    if (!avatar) return '🧑‍💻';
    if (this.legacyAvatarMap[avatar]) return this.legacyAvatarMap[avatar];
    const isValidOption = this.avatarOptions.some(option => option.value === avatar);
    return isValidOption ? avatar : '🧑‍💻';
  }

  get todo(): Task[] {
    return this.columns.find(c => c.id === 'todo')?.tasks || [];
  }

  get inProgress(): Task[] {
    return this.columns.find(c => c.id === 'in-progress')?.tasks || [];
  }

  get done(): Task[] {
    return this.columns.find(c => c.id === 'done')?.tasks || [];
  }

  get totalTasksCount(): number {
    return this.columns.reduce((sum, col) => sum + col.tasks.length, 0);
  }

  get doneTasksCount(): number {
    return this.columns.find(c => c.id === 'done')?.tasks.length || 0;
  }

  get completionPercentage(): number {
    if (this.totalTasksCount === 0) return 0;
    return Math.round((this.doneTasksCount / this.totalTasksCount) * 100);
  }

  get overdueTasksCount(): number {
    return this.columns
      .filter(col => col.id !== 'done')
      .reduce((sum, col) => sum + col.tasks.filter(task => this.getDueDateStatus(task.dueDate) === 'deadline-overdue').length, 0);
  }

  getColumnProgress(col: Column): number {
    if (this.totalTasksCount === 0) return 0;
    return Math.round((col.tasks.length / this.totalTasksCount) * 100);
  }

  get columnDashboardStats(): ColumnDashboardStat[] {
    const total = this.totalTasksCount;
    return this.columns.map(col => ({
      id: col.id,
      title: col.title,
      colorClass: col.colorClass,
      taskCount: col.tasks.length,
      progress: total === 0 ? 0 : Math.round((col.tasks.length / total) * 100)
    }));
  }

  trackByColumnStatId(_: number, stat: ColumnDashboardStat): string {
    return stat.id;
  }

  get connectedDropListIds(): string[] {
    return this.columns.map(col => col.id);
  }

  dropColumn(event: CdkDragDrop<Column[]>) {
    if (event.previousIndex === event.currentIndex) return;
    moveItemInArray(this.columns, event.previousIndex, event.currentIndex);
    this.saveData();
  }
}
