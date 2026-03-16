import { Component, OnInit, OnDestroy, ViewEncapsulation } from '@angular/core';
import { Router } from '@angular/router';
import { Task } from '../models/task.model';
import { ChartData, ChartOptions } from 'chart.js';
import { AngularFireAuth } from '@angular/fire/compat/auth';
import { AuthService } from '../services/auth.service';

interface Column {
  id: string;
  title: string;
  tasks: Task[];
  colorClass: string;
}


@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css'],
  encapsulation: ViewEncapsulation.None
})
export class DashboardComponent implements OnInit, OnDestroy {
  columns: Column[] = [];
  isDarkMode: boolean = false;

  pieChartData: ChartData<'pie'> = { labels: [], datasets: [] };
  barChartData: ChartData<'bar'> = { labels: [], datasets: [] };

  pieChartOptions: ChartOptions<'pie'> = {};
  barChartOptions: ChartOptions<'bar'> = {};
  userEmail = '';
  recentTasks: Task[] = [];
  private readonly weeklyLabels = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  private storageListener?: (event: StorageEvent) => void;

  constructor(
    private router: Router,
    private afAuth: AngularFireAuth,
    private authService: AuthService
  ) { }

  ngOnInit(): void {
    const storedTheme = localStorage.getItem('isDarkMode');
    this.isDarkMode = storedTheme === 'true';
    this.loadColumnsFromStorage();
    this.buildCharts();
    this.loadRecentTasks();
    this.watchBoardDataChanges();
    this.afAuth.user.subscribe(user => {
      this.userEmail = user?.email ?? 'Unknown user';
    });
  }
  ngOnDestroy(): void {
    if (this.storageListener) {
      window.removeEventListener('storage', this.storageListener);
    }
  }

  goToBoard() {
    this.router.navigate(['/board']);
  }

  async logout() {
    await this.authService.logout();
    this.router.navigate(['/login']);
  }

  private loadColumnsFromStorage() {
    const savedData = localStorage.getItem('boardData');
    if (savedData) {
      this.columns = JSON.parse(savedData);
      this.ensureDefaultColumnsAndOrder();
      return;
    }

    const todo = JSON.parse(localStorage.getItem('todo') || '[]');
    const inProgress = JSON.parse(localStorage.getItem('inProgress') || '[]');
    const done = JSON.parse(localStorage.getItem('done') || '[]');

    if (todo.length > 0 || inProgress.length > 0 || done.length > 0) {
      this.columns = [
        { id: 'todo', title: 'To Do', tasks: todo, colorClass: 'dot-blue' },
        { id: 'in-progress', title: 'In Progress', tasks: inProgress, colorClass: 'dot-yellow' },
        { id: 'done', title: 'Done', tasks: done, colorClass: 'dot-green' }
      ];
      this.ensureDefaultColumnsAndOrder();
      return;
    }

    this.columns = [
      { id: 'todo', title: 'To Do', tasks: [], colorClass: 'dot-blue' },
      { id: 'in-progress', title: 'In Progress', tasks: [], colorClass: 'dot-yellow' },
      { id: 'done', title: 'Done', tasks: [], colorClass: 'dot-green' }
    ];
  }

  private ensureDefaultColumnsAndOrder() {
    const defaults: Column[] = [
      { id: 'todo', title: 'To Do', tasks: [], colorClass: 'dot-blue' },
      { id: 'in-progress', title: 'In Progress', tasks: [], colorClass: 'dot-yellow' },
      { id: 'done', title: 'Done', tasks: [], colorClass: 'dot-green' }
    ];

    for (const defCol of defaults) {
      if (!this.columns.some(c => c.id === defCol.id)) {
        this.columns.push(defCol);
      }
    }

    const order: Record<string, number> = { 'todo': 0, 'in-progress': 1, 'done': 2 };
    this.columns.sort((a, b) => {
      const aOrder = order[a.id] ?? 99;
      const bOrder = order[b.id] ?? 99;
      return aOrder - bOrder;
    });
  }

  private getDueDateStatus(dueDate: string | undefined): 'deadline-normal' | 'deadline-near' | 'deadline-overdue' {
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
    }
    return 'deadline-normal';
  }

  get totalTasksCount(): number {
    return this.columns.reduce((sum, col) => sum + col.tasks.length, 0);
  }

  get doneTasksCount(): number {
    return this.columns.find(c => c.id === 'done')?.tasks.length || 0;
  }

  get todoTasksCount(): number {
    return this.columns.find(c => c.id === 'todo')?.tasks.length || 0;
  }

  get inProgressTasksCount(): number {
    return this.columns.find(c => c.id === 'in-progress')?.tasks.length || 0;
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

  get overduePercentage(): number {
    if (this.totalTasksCount === 0) return 0;
    return Math.round((this.overdueTasksCount / this.totalTasksCount) * 100);
  }

  private buildCharts() {
    const todoCount = this.getCountFor('todo');
    const inProgressCount = this.getCountFor('in-progress');
    const doneCount = this.getCountFor('done');
    const overdueCount = this.overdueTasksCount;

    const textColor = this.isDarkMode ? '#e2e8f0' : '#1f2937';
    const gridColor = this.isDarkMode ? 'rgba(148, 163, 184, 0.25)' : 'rgba(99, 102, 241, 0.12)';

    const statusLabels = ['To Do', 'In Progress', 'Done', 'Overdue'];
    const statusData = [todoCount, inProgressCount, doneCount, overdueCount];
    const statusColors = ['#4f46e5', '#f59e0b', '#10b981', '#ef4444'];

    this.pieChartData = {
      labels: statusLabels,
      datasets: [
        {
          data: statusData,
          backgroundColor: statusColors,
          hoverBackgroundColor: ['#4338ca', '#d97706', '#059669', '#f87171'],
          borderWidth: 0
        }
      ]
    };

    this.pieChartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: textColor,
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 16
          }
        },
        tooltip: {
          backgroundColor: this.isDarkMode ? '#0f172a' : '#ffffff',
          titleColor: this.isDarkMode ? '#f8fafc' : '#1e293b',
          bodyColor: this.isDarkMode ? '#e2e8f0' : '#334155',
          borderColor: this.isDarkMode ? '#334155' : '#e2e8f0',
          borderWidth: 1
        }
      },
      animation: {
        duration: 700,
        easing: 'easeOutQuart'
      }
    };

    const weekly = this.buildWeeklyProductivitySeries();
    this.barChartData = {
      labels: weekly.labels,
      datasets: [
        {
          label: 'Completed Tasks',
          data: weekly.data,
          backgroundColor: '#6366f1',
          borderRadius: 10,
          maxBarThickness: 46
        }
      ]
    };

    this.barChartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: this.isDarkMode ? '#0f172a' : '#ffffff',
          titleColor: this.isDarkMode ? '#f8fafc' : '#1e293b',
          bodyColor: this.isDarkMode ? '#e2e8f0' : '#334155',
          borderColor: this.isDarkMode ? '#334155' : '#e2e8f0',
          borderWidth: 1
        }
      },
      scales: {
        x: {
          ticks: { color: textColor, font: { weight: '600' } },
          grid: { display: false }
        },
        y: {
          ticks: { color: textColor, precision: 0 },
          grid: { color: gridColor },
          beginAtZero: true
        }
      },
      animation: {
        duration: 700,
        easing: 'easeOutQuart'
      }
    };
  }

  private getCountFor(columnId: string): number {
    return this.columns.find(c => c.id === columnId)?.tasks.length || 0;
  }

  private buildWeeklyProductivitySeries(): { labels: string[]; data: number[] } {
    const labels = [...this.weeklyLabels];
    const data = new Array(labels.length).fill(0);

    const doneTasks = this.columns.find(c => c.id === 'done')?.tasks || [];
    doneTasks.forEach(task => {
      const completedDate = task.completedDate ? this.parseYmdDate(task.completedDate) : null;
      if (!completedDate) return;
      const dayIndex = this.mapDayIndex(completedDate.getDay());
      data[dayIndex] += 1;
    });

    return { labels, data };
  }

  private mapDayIndex(day: number): number {
    // Date.getDay(): 0=Sun..6=Sat, chart labels are Sat..Fri.
    return (day + 1) % 7;
  }

  private parseYmdDate(value: string): Date | null {
    const parts = value.split('-');
    if (parts.length !== 3) return null;
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const day = Number(parts[2]);
    if (!year || !month || !day) return null;
    return new Date(year, month - 1, day);
  }

  private watchBoardDataChanges() {
    this.storageListener = (event: StorageEvent) => {
      if (event.key === 'boardData') {
        this.refreshFromStorage();
      }
    };
    window.addEventListener('storage', this.storageListener);
  }

  private refreshFromStorage() {
    this.loadColumnsFromStorage();
    this.buildCharts();
    this.loadRecentTasks();
  }

  private loadRecentTasks() {
    const allTasks = this.columns.flatMap(col =>
      col.tasks.map(task => ({
        ...task,
        status: col.title
      }))
    );

    const withDate = allTasks.filter(task => task.createdDate || task.dueDate);
    withDate.sort((a, b) => {
      const aDate = a.createdDate || a.dueDate || '';
      const bDate = b.createdDate || b.dueDate || '';
      return aDate < bDate ? 1 : -1;
    });

    this.recentTasks = withDate.slice(0, 5);
  }
}
