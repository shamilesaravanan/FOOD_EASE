import sql from "@/app/api/utils/sql";

export async function POST(request) {
  try {
    const body = await request.json();
    const { email } = body;

    if (!email) {
      return Response.json({ error: 'Email is required' }, { status: 400 });
    }

    // Check if user exists
    const users = await sql`
      SELECT id, email, role FROM auth_users WHERE email = ${email}
    `;

    if (users.length === 0) {
      return Response.json({ 
        error: 'User not found. Please make sure the user has signed up first.' 
      }, { status: 404 });
    }

    const user = users[0];

    if (user.role === 'admin') {
      return Response.json({ 
        error: 'User is already an admin' 
      }, { status: 400 });
    }

    // Update user role to admin
    await sql`
      UPDATE auth_users 
      SET role = 'admin'
      WHERE id = ${user.id}
    `;

    return Response.json({ 
      success: true, 
      message: `User ${email} has been granted admin privileges` 
    });
  } catch (error) {
    console.error('Error setting up admin:', error);
    return Response.json({ error: 'Failed to setup admin user' }, { status: 500 });
  }
}