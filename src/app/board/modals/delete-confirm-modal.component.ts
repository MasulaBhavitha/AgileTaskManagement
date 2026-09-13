import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Task } from '../../models/task.model';

@Component({
  selector: 'app-delete-confirm-modal',
  templateUrl: './delete-confirm-modal.component.html',
  styleUrls: ['./modal-shared.css']
})
export class DeleteConfirmModalComponent {
  @Input() mode: 'task' | 'column' = 'task';
  @Input() task: Task | null = null;
  @Input() columnTitle = '';
  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();
}
