import sql from "@/app/api/utils/sql";
import { auth } from "@/auth";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const notifications = await sql`
      SELECT id, title, message, type, is_read, created_at
      FROM notifications
      WHERE user_id = ${session.user.id}
      ORDER BY created_at DESC
      LIMIT 50
    `;
    
    return Response.json({ notifications });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return Response.json({ error: 'Failed to fetch notifications' }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { notification_id, is_read } = body;

    if (notification_id) {
      // Mark specific notification as read
      await sql`
        UPDATE notifications 
        SET is_read = ${is_read}
        WHERE id = ${notification_id} AND user_id = ${session.user.id}
      `;
    } else {
      // Mark all notifications as read
      await sql`
        UPDATE notifications 
        SET is_read = true
        WHERE user_id = ${session.user.id}
      `;
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error('Error updating notifications:', error);
    return Response.json({ error: 'Failed to update notifications' }, { status: 500 });
  }
}