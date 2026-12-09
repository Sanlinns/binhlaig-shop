export interface Staff {
  id: number;
  staffId: number | null;

  fullName: string;
  email: string;
  phone: string | null;
  nrc: string | null;

  dateOfBirth: string | null;

  shopId: number;
  shopCode: string;

  role: string | null;
  branch: string | null;
  status: string | null;

  startDate: string | null;
  salary: number | null;

  address: string | null;

  emergencyContact: string | null;
  emergencyPhone: string | null;

  note: string | null;
  imageUrl: string | null;
}

export interface StaffInput {
  staffId: number;

  fullName: string;
  email: string;
  phone: string | null;
  nrc: string | null;

  password?: string;

  dateOfBirth: string | null;

  role: string;
  branch: string | null;
  status: string;

  startDate: string | null;
  salary: number | null;

  address: string | null;

  emergencyContact: string | null;
  emergencyPhone: string | null;

  note: string | null;
}

export interface StaffResponse {
  staff: Staff[];
}