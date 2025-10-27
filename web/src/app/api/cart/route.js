import sql from "@/app/api/utils/sql";
import { auth } from "@/auth";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const cartItems = await sql`
      SELECT 
        c.id, c.quantity, c.special_instructions,
        m.id as menu_item_id, m.name, m.description, m.price, m.image_url
      FROM cart_items c
      JOIN menu_items m ON c.menu_item_id = m.id
      WHERE c.user_id = ${session.user.id}
      ORDER BY c.created_at DESC
    `;
    
    return Response.json({ cartItems });
  } catch (error) {
    console.error('Error fetching cart items:', error);
    return Response.json({ error: 'Failed to fetch cart items' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { menu_item_id, quantity = 1, special_instructions } = body;

    if (!menu_item_id) {
      return Response.json({ error: 'Menu item ID is required' }, { status: 400 });
    }

    // Check if item already exists in cart
    const existingItem = await sql`
      SELECT id, quantity FROM cart_items 
      WHERE user_id = ${session.user.id} AND menu_item_id = ${menu_item_id}
    `;

    let result;
    if (existingItem.length > 0) {
      // Update existing item
      result = await sql`
        UPDATE cart_items 
        SET quantity = ${existingItem[0].quantity + quantity}, 
            special_instructions = ${special_instructions}
        WHERE id = ${existingItem[0].id}
        RETURNING *
      `;
    } else {
      // Add new item
      result = await sql`
        INSERT INTO cart_items (user_id, menu_item_id, quantity, special_instructions)
        VALUES (${session.user.id}, ${menu_item_id}, ${quantity}, ${special_instructions})
        RETURNING *
      `;
    }

    return Response.json({ cartItem: result[0] });
  } catch (error) {
    console.error('Error adding to cart:', error);
    return Response.json({ error: 'Failed to add to cart' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const itemId = searchParams.get('id');

    if (itemId) {
      // Delete specific item
      await sql`
        DELETE FROM cart_items 
        WHERE id = ${itemId} AND user_id = ${session.user.id}
      `;
    } else {
      // Clear entire cart
      await sql`
        DELETE FROM cart_items 
        WHERE user_id = ${session.user.id}
      `;
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error('Error deleting cart items:', error);
    return Response.json({ error: 'Failed to delete cart items' }, { status: 500 });
  }
}