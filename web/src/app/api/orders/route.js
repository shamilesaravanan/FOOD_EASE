import sql from "@/app/api/utils/sql";
import { auth } from "@/auth";

export async function GET(request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');

    let query = `
      SELECT 
        o.id, o.status, o.total_amount, o.delivery_address, o.phone,
        o.payment_method, o.payment_status, o.notes, o.estimated_delivery,
        o.created_at, o.updated_at
      FROM orders o
      WHERE o.user_id = $1
    `;
    
    const params = [session.user.id];
    
    if (status) {
      query += ` AND o.status = $2`;
      params.push(status);
    }
    
    query += ` ORDER BY o.created_at DESC`;

    const orders = await sql(query, params);
    
    // Get order items for each order
    for (let order of orders) {
      const orderItems = await sql`
        SELECT 
          oi.id, oi.quantity, oi.price, oi.special_instructions,
          m.name, m.description, m.image_url
        FROM order_items oi
        JOIN menu_items m ON oi.menu_item_id = m.id
        WHERE oi.order_id = ${order.id}
      `;
      order.items = orderItems;
    }
    
    return Response.json({ orders });
  } catch (error) {
    console.error('Error fetching orders:', error);
    return Response.json({ error: 'Failed to fetch orders' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { delivery_address, phone, notes, payment_method = 'stripe' } = body;

    if (!delivery_address || !phone) {
      return Response.json({ error: 'Delivery address and phone are required' }, { status: 400 });
    }

    // Get cart items
    const cartItems = await sql`
      SELECT 
        c.id, c.quantity, c.special_instructions,
        m.id as menu_item_id, m.name, m.price
      FROM cart_items c
      JOIN menu_items m ON c.menu_item_id = m.id
      WHERE c.user_id = ${session.user.id}
    `;

    if (cartItems.length === 0) {
      return Response.json({ error: 'Cart is empty' }, { status: 400 });
    }

    // Calculate total
    const totalAmount = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    // Create order and order items in a transaction
    const [orderResult] = await sql.transaction([
      sql`
        INSERT INTO orders (user_id, total_amount, delivery_address, phone, payment_method, notes, estimated_delivery)
        VALUES (${session.user.id}, ${totalAmount}, ${delivery_address}, ${phone}, ${payment_method}, ${notes}, ${new Date(Date.now() + 45 * 60 * 1000)})
        RETURNING *
      `
    ]);

    const order = orderResult[0];

    // Insert order items
    for (const item of cartItems) {
      await sql`
        INSERT INTO order_items (order_id, menu_item_id, quantity, price, special_instructions)
        VALUES (${order.id}, ${item.menu_item_id}, ${item.quantity}, ${item.price}, ${item.special_instructions})
      `;
    }

    // Clear cart
    await sql`DELETE FROM cart_items WHERE user_id = ${session.user.id}`;

    // Create notification
    await sql`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (${session.user.id}, 'Order Placed', 'Your order #${order.id} has been placed successfully!', 'order_update')
    `;

    return Response.json({ order });
  } catch (error) {
    console.error('Error creating order:', error);
    return Response.json({ error: 'Failed to create order' }, { status: 500 });
  }
}