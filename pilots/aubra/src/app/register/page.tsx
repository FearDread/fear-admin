import AccountForm from '@/features/theme/AccountForm';
import Breadcrumb from '@/features/theme/Breadcrumb';

export default function Register() {
  return <><Breadcrumb title="Register" /><AccountForm action="Register" fields={'Name,Email,Password'.split(',')} /></>;
}
