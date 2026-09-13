import { Component, EventEmitter, Input, Output } from '@angular/core';

interface ColumnOption {
  id: string;
  title: string;
}

@Component({
  selector: 'app-edit-column-modal',
  templateUrl: './edit-column-modal.component.html',
  styleUrls: ['./modal-shared.css']
})
export class EditColumnModalComponent {
  @Input() columns: ColumnOption[] = [];
  @Input() columnId = '';
  @Input() columnTitle = '';
  @Output() columnIdChange = new EventEmitter<string>();
  @Output() columnTitleChange = new EventEmitter<string>();
  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();
}
