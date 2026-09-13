import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { BoardComponent } from './board.component';
import { Task } from '../models/task.model';

describe('BoardComponent', () => {
  let board: BoardComponent;
  let http: jasmine.SpyObj<HttpClient>;

  const dateAtOffset = (days: number): string => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  };

  const task = (overrides: Partial<Task>): Task => ({
    id: 'task-1',
    title: 'Write tests',
    description: '',
    status: 'todo',
    priority: 'medium',
    ...overrides
  });

  beforeEach(() => {
    http = jasmine.createSpyObj<HttpClient>('HttpClient', ['post']);
    http.post.and.returnValue(of({ status: 200 } as never));
    board = new BoardComponent(
      { navigate: jasmine.createSpy('navigate') } as unknown as Router,
      http
    );
    board.columns = [
      { id: 'todo', title: 'To Do', tasks: [], colorClass: 'dot-blue', filterPriority: 'all', filterMonth: 'all' },
      { id: 'done', title: 'Done', tasks: [], colorClass: 'dot-green', filterPriority: 'all', filterMonth: 'all' }
    ];
  });

  it('classifies overdue, near-deadline, and normal dates', () => {
    expect(board.getDueDateStatus(dateAtOffset(-1))).toBe('deadline-overdue');
    expect(board.getDueDateStatus(dateAtOffset(2))).toBe('deadline-near');
    expect(board.getDueDateStatus(dateAtOffset(10))).toBe('deadline-normal');
  });

  it('filters tasks by search term, priority, and month', () => {
    const column = board.columns[0];
    column.tasks = [
      task({ id: 'one', title: 'Fix login', priority: 'high', dueDate: '2026-09-15' }),
      task({ id: 'two', title: 'Write docs', priority: 'low', dueDate: '2026-10-15' })
    ];

    board.searchTerm = 'login';
    expect(board.filterTasks(column).map(item => item.id)).toEqual(['one']);

    board.searchTerm = '';
    column.filterPriority = 'low';
    expect(board.filterTasks(column).map(item => item.id)).toEqual(['two']);

    column.filterPriority = 'all';
    column.filterMonth = '09';
    expect(board.filterTasks(column).map(item => item.id)).toEqual(['one']);
  });

  it('rejects duplicate column names', () => {
    board.newColumnTitle = ' To Do ';
    spyOn(board, 'showNotification');

    board.addColumn();

    expect(board.columns.length).toBe(2);
    expect(board.showNotification).toHaveBeenCalledWith(
      'A column with this name already exists.', 'error', 4000
    );
    expect(http.post).not.toHaveBeenCalled();
  });

  it('removes the selected column', () => {
    board.columns.push({ id: 'custom', title: 'Custom', tasks: [], colorClass: 'dot-purple' });
    board.currentColumnToDeleteId = 'custom';
    spyOn(board, 'showNotification');

    board.confirmDeleteColumn();

    expect(board.columns.map(column => column.id)).toEqual(['todo', 'done']);
    expect(board.showNotification).toHaveBeenCalledWith('Column deleted', 'error', 3000);
  });
});