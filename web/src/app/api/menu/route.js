import sql from "@/app/api/utils/sql";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get('category');
    const search = searchParams.get('search');

    let query = `
      SELECT 
        m.id, m.name, m.description, m.price, m.image_url, 
        m.is_available, m.preparation_time,
        c.name as category_name, c.id as category_id
      FROM menu_items m
      LEFT JOIN categories c ON m.category_id = c.id
      WHERE m.is_available = true
    `;
    
    const params = [];
    
    if (categoryId) {
      query += ` AND m.category_id = $${params.length + 1}`;
      params.push(categoryId);
    }
    
    if (search) {
      query += ` AND (LOWER(m.name) LIKE LOWER($${params.length + 1}) OR LOWER(m.description) LIKE LOWER($${params.length + 1}))`;
      params.push(`%${search}%`);
    }
    
    query += ` ORDER BY c.name, m.name`;

    const menuItems = await sql(query, params);
    
    return Response.json({ menuItems });
  } catch (error) {
    console.error('Error fetching menu items:', error);
    return Response.json({ error: 'Failed to fetch menu items' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { name, description, price, image_url, category_id, preparation_time } = body;

    if (!name || !price || !category_id) {
      return Response.json({ error: 'Name, price, and category are required' }, { status: 400 });
    }

    const result = await sql`
      INSERT INTO menu_items (name, description, price, image_url, category_id, preparation_time)
      VALUES (${name}, ${description}, ${price}, ${image_url}, ${category_id}, ${preparation_time || 15})
      RETURNING *
    `;

    return Response.json({ menuItem: result[0] });
  } catch (error) {
    console.error('Error creating menu item:', error);
    return Response.json({ error: 'Failed to create menu item' }, { status: 500 });
  }
}