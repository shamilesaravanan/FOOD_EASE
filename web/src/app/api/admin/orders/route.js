import sql from "@/app/api/utils/sql";
import { auth } from "@/auth";

export async function GET(request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if user is admin - using auth_users table
    const users = await sql`
      SELECT role FROM auth_users WHERE id = ${session.user.id}
    `;

    if (!users[0] || users[0].role !== "admin") {
      return Response.json({ error: "Admin access required" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        o.id, o.status, o.total_amount, o.delivery_address, o.phone,
        o.payment_method, o.payment_status, o.notes, o.estimated_delivery,
        o.created_at, o.updated_at,
        u.name as customer_name, u.email as customer_email
      FROM orders o
      JOIN auth_users u ON o.user_id = u.id
    `;

    const params = [];

    if (status) {
      query += ` WHERE o.status = $${params.length + 1}`;
      params.push(status);
    }

    query += ` ORDER BY o.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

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

    // Get total count for pagination
    let countQuery = "SELECT COUNT(*) as total FROM orders";
    const countParams = [];

    if (status) {
      countQuery += " WHERE status = $1";
      countParams.push(status);
    }

    const countResult = await sql(countQuery, countParams);
    const total = parseInt(countResult[0].total);

    return Response.json({
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching admin orders:", error);
    return Response.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if user is admin - using auth_users table
    const users = await sql`
      SELECT role FROM auth_users WHERE id = ${session.user.id}
    `;

    if (!users[0] || users[0].role !== "admin") {
      return Response.json({ error: "Admin access required" }, { status: 403 });
    }

    const body = await request.json();
    const { order_id, status, estimated_delivery } = body;

    if (!order_id || !status) {
      return Response.json(
        { error: "Order ID and status are required" },
        { status: 400 },
      );
    }

    const validStatuses = [
      "pending",
      "confirmed",
      "preparing",
      "ready",
      "delivered",
      "cancelled",
    ];
    if (!validStatuses.includes(status)) {
      return Response.json({ error: "Invalid status" }, { status: 400 });
    }

    // Update order status
    const setClauses = ["status = $2", "updated_at = CURRENT_TIMESTAMP"];
    const params = [order_id, status];

    if (estimated_delivery) {
      setClauses.push(`estimated_delivery = $${params.length + 1}`);
      params.push(estimated_delivery);
    }

    const updateQuery = `
      UPDATE orders 
      SET ${setClauses.join(", ")}
      WHERE id = $1
      RETURNING *
    `;

    const result = await sql(updateQuery, params);

    if (result.length === 0) {
      return Response.json({ error: "Order not found" }, { status: 404 });
    }

    const order = result[0];

    // Get customer info for notification - using auth_users table
    const customerInfo = await sql`
      SELECT u.id as user_id FROM auth_users u
      JOIN orders o ON u.id = o.user_id
      WHERE o.id = ${order_id}
    `;

    if (customerInfo.length > 0) {
      // Create notification for customer
      const statusMessages = {
        confirmed: "Your order has been confirmed and is being prepared.",
        preparing: "Your order is now being prepared by our kitchen.",
        ready: "Your order is ready for pickup/delivery!",
        delivered: "Your order has been delivered. Enjoy your meal!",
        cancelled:
          "Your order has been cancelled. Please contact us if you have questions.",
      };

      await sql`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES (${customerInfo[0].user_id}, 'Order Update', 'Order #${order_id}: ${statusMessages[status]}', 'order_update')
      `;
    }

    return Response.json({ order });
  } catch (error) {
    console.error("Error updating order:", error);
    return Response.json({ error: "Failed to update order" }, { status: 500 });
  }
}
