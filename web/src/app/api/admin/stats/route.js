import sql from "@/app/api/utils/sql";
import { auth } from "@/auth";

export async function GET() {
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

    // Get today's date range
    const today = new Date();
    const startOfDay = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    );
    const endOfDay = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + 1,
    );

    // Get this week's date range
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    // Get this month's date range
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    // Total orders and revenue
    const totalStats = await sql`
      SELECT 
        COUNT(*) as total_orders,
        COALESCE(SUM(total_amount), 0) as total_revenue,
        COUNT(CASE WHEN payment_status = 'completed' THEN 1 END) as paid_orders
      FROM orders
    `;

    // Today's stats
    const todayStats = await sql`
      SELECT 
        COUNT(*) as today_orders,
        COALESCE(SUM(total_amount), 0) as today_revenue
      FROM orders
      WHERE created_at >= ${startOfDay} AND created_at < ${endOfDay}
    `;

    // This week's stats
    const weekStats = await sql`
      SELECT 
        COUNT(*) as week_orders,
        COALESCE(SUM(total_amount), 0) as week_revenue
      FROM orders
      WHERE created_at >= ${startOfWeek}
    `;

    // This month's stats
    const monthStats = await sql`
      SELECT 
        COUNT(*) as month_orders,
        COALESCE(SUM(total_amount), 0) as month_revenue
      FROM orders
      WHERE created_at >= ${startOfMonth}
    `;

    // Order status breakdown
    const statusStats = await sql`
      SELECT 
        status,
        COUNT(*) as count
      FROM orders
      GROUP BY status
      ORDER BY count DESC
    `;

    // Popular menu items
    const popularItems = await sql`
      SELECT 
        m.name,
        m.image_url,
        SUM(oi.quantity) as total_ordered,
        COUNT(DISTINCT oi.order_id) as order_count
      FROM order_items oi
      JOIN menu_items m ON oi.menu_item_id = m.id
      JOIN orders o ON oi.order_id = o.id
      WHERE o.created_at >= ${startOfMonth}
      GROUP BY m.id, m.name, m.image_url
      ORDER BY total_ordered DESC
      LIMIT 10
    `;

    // Recent orders - using auth_users table
    const recentOrders = await sql`
      SELECT 
        o.id, o.status, o.total_amount, o.created_at,
        u.name as customer_name
      FROM orders o
      JOIN auth_users u ON o.user_id = u.id
      ORDER BY o.created_at DESC
      LIMIT 5
    `;

    // Revenue by day for the last 7 days
    const revenueByDay = await sql`
      SELECT 
        DATE(created_at) as date,
        COALESCE(SUM(total_amount), 0) as revenue,
        COUNT(*) as orders
      FROM orders
      WHERE created_at >= ${new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)}
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `;

    return Response.json({
      totalStats: totalStats[0],
      todayStats: todayStats[0],
      weekStats: weekStats[0],
      monthStats: monthStats[0],
      statusStats,
      popularItems,
      recentOrders,
      revenueByDay,
    });
  } catch (error) {
    console.error("Error fetching admin stats:", error);
    return Response.json({ error: "Failed to fetch stats" }, { status: 500 });
  }
}
