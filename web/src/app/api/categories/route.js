import sql from "@/app/api/utils/sql";

export async function GET() {
  try {
    const categories = await sql`
      SELECT id, name, description, image_url, is_active
      FROM categories
      WHERE is_active = true
      ORDER BY name
    `;
    
    return Response.json({ categories });
  } catch (error) {
    console.error('Error fetching categories:', error);
    return Response.json({ error: 'Failed to fetch categories' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { name, description, image_url } = body;

    if (!name) {
      return Response.json({ error: 'Name is required' }, { status: 400 });
    }

    const result = await sql`
      INSERT INTO categories (name, description, image_url)
      VALUES (${name}, ${description}, ${image_url})
      RETURNING *
    `;

    return Response.json({ category: result[0] });
  } catch (error) {
    console.error('Error creating category:', error);
    return Response.json({ error: 'Failed to create category' }, { status: 500 });
  }
}