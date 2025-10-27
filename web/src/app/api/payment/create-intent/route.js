import sql from "@/app/api/utils/sql";
import { auth } from "@/auth";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function POST(request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { order_id } = body;

    if (!order_id) {
      return Response.json({ error: "Order ID is required" }, { status: 400 });
    }

    // Get order details
    const orders = await sql`
      SELECT id, total_amount, user_id, payment_status
      FROM orders
      WHERE id = ${order_id} AND user_id = ${session.user.id}
    `;

    if (orders.length === 0) {
      return Response.json({ error: "Order not found" }, { status: 404 });
    }

    const order = orders[0];

    if (order.payment_status === "completed") {
      return Response.json({ error: "Order already paid" }, { status: 400 });
    }

    // Create or retrieve Stripe customer
    let stripeCustomerId;

    // First check if user already has a stripe customer ID in auth_users table
    const authUsers = await sql`
      SELECT stripe_customer_id FROM auth_users WHERE id = ${session.user.id}
    `;

    if (authUsers[0]?.stripe_customer_id) {
      stripeCustomerId = authUsers[0].stripe_customer_id;
    } else {
      const customer = await stripe.customers.create({
        email: session.user.email,
        name: session.user.name,
      });
      stripeCustomerId = customer.id;

      // Update auth_users table with stripe customer ID
      await sql`
        UPDATE auth_users 
        SET stripe_customer_id = ${stripeCustomerId}
        WHERE id = ${session.user.id}
      `;
    }

    // Create payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(order.total_amount * 100), // Convert to cents
      currency: "usd",
      customer: stripeCustomerId,
      metadata: {
        order_id: order.id.toString(),
        user_id: session.user.id,
      },
    });

    // Update order with payment intent ID
    await sql`
      UPDATE orders 
      SET stripe_payment_intent_id = ${paymentIntent.id}
      WHERE id = ${order.id}
    `;

    return Response.json({
      client_secret: paymentIntent.client_secret,
      payment_intent_id: paymentIntent.id,
    });
  } catch (error) {
    console.error("Error creating payment intent:", error);
    return Response.json(
      { error: "Failed to create payment intent" },
      { status: 500 },
    );
  }
}
