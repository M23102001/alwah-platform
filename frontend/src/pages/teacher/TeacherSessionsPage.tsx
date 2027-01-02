import { OnlineSessionsPanel } from '../../components/OnlineSessionsPanel';
import { DashboardLayout } from '../../layouts/DashboardLayout';

export function TeacherSessionsPage() {
  return (
    <DashboardLayout>
      <OnlineSessionsPanel showHeading />
    </DashboardLayout>
  );
}
