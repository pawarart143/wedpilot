import { AuthForm } from '../auth-form';
import { signIn } from '../actions';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <AuthForm mode="login" action={signIn} next={next} />;
}
