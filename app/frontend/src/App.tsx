import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Index from './pages/Index';
import AuthCallback from './pages/AuthCallback';
import AuthError from './pages/AuthError';
import AuthSignIn from './pages/AuthSignIn';
import Teacher from './pages/Teacher';
import TeacherHomework from './pages/TeacherHomework';
import TeacherHomeworkResults from './pages/TeacherHomeworkResults';
import StudentHomework from './pages/StudentHomework';
import TeacherExam from './pages/TeacherExam';
import TeacherStudent from './pages/TeacherStudent';
import TeacherLesson from './pages/TeacherLesson';
import TeacherRewards from './pages/TeacherRewards';
import Student from './pages/Student';
import Parent from './pages/Parent';
import Admin from './pages/Admin';
import AdminAccounts from './pages/AdminAccounts';
import AdminCurriculum from './pages/AdminCurriculum';
import AdminIsbar from './pages/AdminIsbar';
import Isbar from './pages/Isbar';
import IsbarSignup from './pages/IsbarSignup';
import IsbarSession from './pages/IsbarSession';
import IsbarProgress from './pages/IsbarProgress';
import KidsLearn from './pages/KidsLearn';
// MODULE_IMPORTS_START
// MODULE_IMPORTS_END

const queryClient = new QueryClient();

const RootEntry = () =>
  new URLSearchParams(window.location.search).get('kids') === '1' ? <KidsLearn /> : <Index />;

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<RootEntry />} />
    <Route path="/kids" element={<KidsLearn />} />
    <Route path="/teacher" element={<Teacher />} />
    <Route path="/teacher/homework" element={<TeacherHomework />} />
    <Route path="/teacher/homework/:id" element={<TeacherHomeworkResults />} />
    <Route path="/teacher/exam" element={<TeacherExam />} />
    <Route path="/teacher/lesson" element={<TeacherLesson />} />
    <Route path="/teacher/rewards" element={<TeacherRewards />} />
    <Route path="/teacher/student/:id" element={<TeacherStudent />} />
    <Route path="/student" element={<Student />} />
    <Route path="/student/homework" element={<StudentHomework />} />
    <Route path="/parent" element={<Parent />} />
    <Route path="/admin" element={<Admin />} />
    <Route path="/admin/accounts" element={<AdminAccounts />} />
    <Route path="/admin/curriculum" element={<AdminCurriculum />} />
    <Route path="/admin/isbar" element={<AdminIsbar />} />
    <Route path="/isbar" element={<Isbar />} />
    <Route path="/isbar/signup" element={<IsbarSignup />} />
    <Route path="/isbar/session" element={<IsbarSession />} />
    <Route path="/isbar/progress" element={<IsbarProgress />} />
    <Route path="/auth/callback" element={<AuthCallback />} />
    <Route path="/auth/error" element={<AuthError />} />
    <Route path="/auth/sign-in" element={<AuthSignIn />} />
    {/* MODULE_ROUTES_START */}
    {/* MODULE_ROUTES_END */}
  </Routes>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    {/* MODULE_PROVIDERS_START */}
    {/* MODULE_PROVIDERS_END */}
    <TooltipProvider>
      <Toaster />
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </TooltipProvider>
    {/* MODULE_PROVIDERS_CLOSE */}
  </QueryClientProvider>
);

export default App;
export { AppRoutes };