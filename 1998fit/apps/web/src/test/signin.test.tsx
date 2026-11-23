import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import i18n from '../lib/i18n';
import { AuthProvider } from '../lib/auth';
import { SignIn } from '../routes/SignIn';

function renderSignIn() {
  return render(
    <I18nextProvider i18n={i18n}>
      <AuthProvider>
        <SignIn />
      </AuthProvider>
    </I18nextProvider>,
  );
}

describe('sign-in', () => {
  afterEach(() => vi.restoreAllMocks());

  it('rejects a non-Iraqi number before calling the API', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    renderSignIn();
    await userEvent.type(screen.getByPlaceholderText('07XX XXX XXXX'), '0612345678');
    await userEvent.click(screen.getByRole('button', { name: 'أرسل الرمز' }));
    expect(screen.getByRole('alert')).toHaveTextContent('أدخل رقم موبايل عراقي صحيح');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('normalises the phone, requests a code and shows the OTP step', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ status: 'accepted' }), { status: 202 }));
    renderSignIn();
    await userEvent.type(screen.getByPlaceholderText('07XX XXX XXXX'), '0770 123 4567');
    await userEvent.click(screen.getByRole('button', { name: 'أرسل الرمز' }));
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe('/v1/auth/otp/request');
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({ channel: 'sms', target: '+9647701234567' });
    expect(await screen.findByText('أرسلنا رمزاً من 6 أرقام إلى \u2066+9647701234567\u2069')).toBeInTheDocument();
  });

  it('shows the localized problem title returned by the API', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('{}', { status: 202 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ title: 'الرمز غير صحيح أو انتهت صلاحيته', status: 401, code: 'OTP_INVALID' }), { status: 401 }));
    renderSignIn();
    await userEvent.type(screen.getByPlaceholderText('07XX XXX XXXX'), '07701234567');
    await userEvent.click(screen.getByRole('button', { name: 'أرسل الرمز' }));
    await userEvent.type(await screen.findByLabelText('أدخل الرمز'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'تأكيد' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('الرمز غير صحيح أو انتهت صلاحيته');
  });
});
