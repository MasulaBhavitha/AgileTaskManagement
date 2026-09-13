import { Component, EventEmitter, Input, Output } from '@angular/core';
import { User } from '../../models/user.model';

interface AvatarOption {
  value: string;
  label: string;
}

@Component({
  selector: 'app-edit-profile-modal',
  templateUrl: './edit-profile-modal.component.html',
  styleUrls: ['./modal-shared.css']
})
export class EditProfileModalComponent {
  @Input() user: User = { email: '', username: '', role: '', avatar: '' };
  @Input() avatarOptions: AvatarOption[] = [];
  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();
}
