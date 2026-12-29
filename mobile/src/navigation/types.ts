export type RootStackParamList = {
  Tabs: undefined;
  ChangePassword: undefined;
  Settings: undefined;
  CheckFlow: { side: 'checkIn' | 'checkOut' };
  Notifications: undefined;
  Search: undefined;
  CustomerDetail: { id: string; name: string; chat?: 'team' };
  TeamChat: undefined;
  LeadDetail: { id: string; name: string };
  LeadQuickAdd: undefined;
  CustomerForm: { id?: string } | undefined;
  TaskForm: { customerId?: string; taskId?: string } | undefined;
  Leaves: undefined;
  LeaveApply: undefined;
  LeaveApprovals: undefined;
  Dashboard: undefined;
  AttendanceCalendar: { employeeId?: string; name?: string } | undefined;
  Salary: undefined;
  Employees: undefined;
  EmployeeForm: { id?: string } | undefined;
  Architects: undefined;
  ArchitectForm: { id?: string } | undefined;
  StyleGuide: undefined;
  SignInPreview: undefined;
  ForcedPasswordPreview: undefined;
};

export type TabParamList = {
  Home: undefined;
  Attendance: undefined;
  Crm: { tab?: 'tickets' | 'leads' | 'tasks' | 'chat'; pending?: boolean } | undefined;
  More: undefined;
};
