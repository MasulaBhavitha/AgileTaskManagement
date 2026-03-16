export interface Task {
  id: string;
  title: string;
  description: string;
  status: string;
  priority: 'low' | 'medium' | 'high';
  dueDate?: string;
  createdDate?: string;
  completedDate?: string;
  isEditing?: boolean;
}
