import sql from "@/app/api/utils/sql";
import { auth } from "@/auth";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const menuItemId = searchParams.get('menu_item_id');

    let query = `
      SELECT 
        r.id, r.rating, r.comment, r.created_at,
        u.name as user_name
      FROM reviews r
      JOIN auth_users u ON r.user_id = u.id
    `;
    
    const params = [];
    
    if (menuItemId) {
      query += ` WHERE r.menu_item_id = $1`;
      params.push(menuItemId);
    }
    
    query += ` ORDER BY r.created_at DESC`;

    const reviews = await sql(query, params);
    
    return Response.json({ reviews });
  } catch (error) {
    console.error('Error fetching reviews:', error);
    return Response.json({ error: 'Failed to fetch reviews' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { menu_item_id, order_id, rating, comment } = body;

    if (!menu_item_id || !order_id || !rating) {
      return Response.json({ error: 'Menu item ID, order ID, and rating are required' }, { status: 400 });
    }

    if (rating < 1 || rating > 5) {
      return Response.json({ error: 'Rating must be between 1 and 5' }, { status: 400 });
    }

    // Check if user has already reviewed this item for this order
    const existingReview = await sql`
      SELECT id FROM reviews 
      WHERE user_id = ${session.user.id} AND menu_item_id = ${menu_item_id} AND order_id = ${order_id}
    `;

    if (existingReview.length > 0) {
      return Response.json({ error: 'You have already reviewed this item' }, { status: 400 });
    }

    // Verify the order belongs to the user and contains the menu item
    const orderItem = await sql`
      SELECT oi.id FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE o.user_id = ${session.user.id} AND o.id = ${order_id} AND oi.menu_item_id = ${menu_item_id}
    `;

    if (orderItem.length === 0) {
      return Response.json({ error: 'Invalid order or menu item' }, { status: 400 });
    }

    const result = await sql`
      INSERT INTO reviews (user_id, menu_item_id, order_id, rating, comment)
      VALUES (${session.user.id}, ${menu_item_id}, ${order_id}, ${rating}, ${comment})
      RETURNING *
    `;

    return Response.json({ review: result[0] });
  } catch (error) {
    console.error('Error creating review:', error);
    return Response.json({ error: 'Failed to create review' }, { status: 500 });
  }
}