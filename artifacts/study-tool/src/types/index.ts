export interface Class {
  id: number;
  name: string;
  display_order: number;
}

export interface Medium {
  id: number;
  name: string;
  display_order: number;
}

export interface Subject {
  id: number;
  name: string;
  class_id: number;
  medium_id: number;
}

export interface FileCategory {
  id: number;
  name: string;
  display_order: number;
}

export interface FileType {
  id: number;
  name: string;
  display_order: number;
}

export interface StudyFile {
  id: number;
  subject_id: number;
  file_type_id: number;
  file_category_id: number;
  file_name: string;
  file_path: string;
  file_size: number | null;
  uploaded_at: string;
}
