import sql from "@/app/api/utils/sql";
import { auth } from "@/auth";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function POST(request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { payment_intent_id } = body;

    if (!payment_intent_id) {
      return Response.json({ error: 'Payment intent ID is required' }, { status: 400 });
    }

    // Retrieve payment intent from Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(payment_intent_id);

    if (paymentIntent.status === 'succeeded') {
      const orderId = paymentIntent.metadata.order_id;

      // Update order payment status
      await sql`
        UPDATE orders 
        SET payment_status = 'completed', updated_at = CURRENT_TIMESTAMP
        WHERE id = ${orderId} AND user_id = ${session.user.id}
      `;

      // Create success notification
      await sql`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES (${session.user.id}, 'Payment Successful', 'Your payment for order #${orderId} has been processed successfully!', 'success')
      `;

      return Response.json({ 
        success: true, 
        order_id: orderId,
        payment_status: 'completed' 
      });
    } else {
      return Response.json({ 
        success: false, 
        payment_status: paymentIntent.status 
      });
    }
  } catch (error) {
    console.error('Error confirming payment:', error);
    return Response.json({ error: 'Failed to confirm payment' }, { status: 500 });
  }
}