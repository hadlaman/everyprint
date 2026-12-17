// One Edge Function, many routes: /functions/v1/api/<route>
// Keeping everything in one function keeps deploys simple and shares one copy of lib.ts.
import { json, CORS } from './lib.ts';
import checkout from './checkout.ts';
import confirmOrder from './confirm-order.ts';
import stripeWebhook from './stripe-webhook.ts';
import chat from './chat.ts';
import contact from './contact.ts';
import notifyOrder from './notify-order.ts';
import perks from './perks.ts';
import deleteAgent from './delete-agent.ts';
import customPrice from './custom-price.ts';
import welcome from './welcome.ts';
import adminTools from './admin-tools.ts';
import notifyManual from './notify-manual.ts';
import invoiceManual from './invoice-manual.ts';
import recoCheck from './reco-check.ts';
import subscribers, { unsubscribe, mySubscription } from './subscribers.ts';
import invite, { join } from './invite.ts';

const ROUTES: Record<string, (req: Request) => Promise<Response>> = {
  checkout,
  'confirm-order': confirmOrder,
  'stripe-webhook': stripeWebhook,
  chat,
  contact,
  'notify-order': notifyOrder,
  perks,
  'delete-agent': deleteAgent,
  'custom-price': customPrice,
  welcome,
  'admin-tools': adminTools,
  'notify-manual': notifyManual,
  'invoice-manual': invoiceManual,
  'reco-check': recoCheck,
  subscribers,
  unsubscribe,
  'my-subscription': mySubscription,
  'invite-client': invite,
  join,
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const route = new URL(req.url).pathname.split('/').filter(Boolean).pop() || '';
  const handler = ROUTES[route];
  if (!handler) return json({ error: 'Not found' }, 404);
  try {
    return await handler(req);
  } catch (e) {
    if (e instanceof Response) return e;
    console.error(route, e);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
});
