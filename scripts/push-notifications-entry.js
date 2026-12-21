import { PushNotifications } from '@capacitor/push-notifications';

let started = false;

export async function initPushNotifications(config) {
  if (started || !config?.SUPABASE_URL || !config?.SUPABASE_ANON_JWT) return;
  if (window.Capacitor?.getPlatform?.() !== 'android') return;
  started = true;

  const registerToken = async ({ value }) => {
    if (!value) return;
    const response = await fetch(`${config.SUPABASE_URL}/functions/v1/push-notifications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.SUPABASE_ANON_JWT,
        Authorization: `Bearer ${config.SUPABASE_ANON_JWT}`
      },
      body: JSON.stringify({ action: 'register', token: value, platform: 'android' })
    });
    if (!response.ok) throw new Error(`Push token registration failed: ${response.status}`);
  };

  await PushNotifications.addListener('registration', token => {
    registerToken(token).catch(error => console.warn('Push token registration failed:', error));
  });
  await PushNotifications.addListener('registrationError', error => {
    console.warn('Push registration error:', error);
  });

  const permission = await PushNotifications.checkPermissions();
  let receive = permission.receive;
  if (receive !== 'granted') {
    receive = (await PushNotifications.requestPermissions()).receive;
  }
  if (receive === 'granted') await PushNotifications.register();
}
