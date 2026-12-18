import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { OnboardingForm } from './form';

export default async function Onboarding() {
  const { org } = await getSession();
  if (org) redirect('/dashboard');
  return <OnboardingForm />;
}
