import AccountForm from '@/features/theme/AccountForm';
import Breadcrumb from '@/features/theme/Breadcrumb';

export default function Login() {
  return <><Breadcrumb title="Login" /><AccountForm action="Login" fields={'Email,Password'.split(',')} /></>;
}
