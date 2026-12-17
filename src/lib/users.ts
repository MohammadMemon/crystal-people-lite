export type Role = 'manager' | 'employee';

export interface User {
  id: string;
  name: string;
  role: Role;
  title: string;
}

export const MANAGER: User = {
  id: 'mgr-1',
  name: 'Priya Sharma',
  role: 'manager',
  title: 'Operations Manager',
};

export const EMPLOYEES: User[] = [
  { id: 'emp-1', name: 'Aarav Mehta', role: 'employee', title: 'Cold Chain Coordinator' },
  { id: 'emp-2', name: 'Sneha Nair', role: 'employee', title: 'Fleet Dispatch Lead' },
  { id: 'emp-3', name: 'Rohan Verma', role: 'employee', title: 'Warehouse Supervisor' },
  { id: 'emp-4', name: 'Kavya Iyer', role: 'employee', title: 'QA & Compliance Analyst' },
  { id: 'emp-5', name: 'Vikram Joshi', role: 'employee', title: 'Night Shift Dispatcher' },
  { id: 'emp-6', name: 'Ananya Rao', role: 'employee', title: 'Reefer Maintenance Tech' },
  { id: 'emp-7', name: 'Devansh Kulkarni', role: 'employee', title: 'Inventory Specialist' },
  { id: 'emp-8', name: 'Meera Krishnan', role: 'employee', title: 'Route Planner' },
  { id: 'emp-9', name: 'Siddharth Gupta', role: 'employee', title: 'Dock Operations Lead' },
  { id: 'emp-10', name: 'Pooja Deshmukh', role: 'employee', title: 'Temperature Audit Tech' },
  { id: 'emp-11', name: 'Arjun Menon', role: 'employee', title: 'Fleet Safety Officer' },
  { id: 'emp-12', name: 'Neha Bansal', role: 'employee', title: 'Client Logistics Rep' },
  { id: 'emp-13', name: 'Karan Malhotra', role: 'employee', title: 'Cold Storage Operator' },
  { id: 'emp-14', name: 'Divya Pillai', role: 'employee', title: 'Packaging QA Lead' },
  { id: 'emp-15', name: 'Aditya Sen', role: 'employee', title: 'Transport Coordinator' },
  { id: 'emp-16', name: 'Ritu Chatterjee', role: 'employee', title: 'Compliance Specialist' },
  { id: 'emp-17', name: 'Nikhil Tiwari', role: 'employee', title: 'Shift Supervisor' },
  { id: 'emp-18', name: 'Swati Hegde', role: 'employee', title: 'Vendor Relations Rep' },
  { id: 'emp-19', name: 'Harshvardhan Roy', role: 'employee', title: 'Telemetry Analyst' },
  { id: 'emp-20', name: 'Tanvi Kapoor', role: 'employee', title: 'Dispatch Analyst' },
];

export const ALL_USERS: User[] = [MANAGER, ...EMPLOYEES];
