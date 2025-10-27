import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, ShoppingCart, Star, Plus, Minus, User, Bell } from 'lucide-react';
import useUser from '@/utils/useUser';

export default function HomePage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [cartItems, setCartItems] = useState({});
  const queryClient = useQueryClient();
  const { data: user } = useUser();

  // Fetch categories
  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const response = await fetch('/api/categories');
      if (!response.ok) throw new Error('Failed to fetch categories');
      return response.json();
    },
  });

  // Fetch menu items
  const { data: menuData, isLoading: menuLoading } = useQuery({
    queryKey: ['menu', selectedCategory, searchTerm],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedCategory) params.append('category', selectedCategory);
      if (searchTerm) params.append('search', searchTerm);
      
      const response = await fetch(`/api/menu?${params}`);
      if (!response.ok) throw new Error('Failed to fetch menu items');
      return response.json();
    },
  });

  // Fetch cart
  const { data: cartData } = useQuery({
    queryKey: ['cart'],
    queryFn: async () => {
      if (!user) return { cartItems: [] };
      const response = await fetch('/api/cart');
      if (!response.ok) throw new Error('Failed to fetch cart');
      return response.json();
    },
    enabled: !!user,
  });

  // Add to cart mutation
  const addToCartMutation = useMutation({
    mutationFn: async ({ menu_item_id, quantity = 1 }) => {
      const response = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ menu_item_id, quantity }),
      });
      if (!response.ok) throw new Error('Failed to add to cart');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });

  const categories = categoriesData?.categories || [];
  const menuItems = menuData?.menuItems || [];
  const cart = cartData?.cartItems || [];

  const cartTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddToCart = (menuItem) => {
    if (!user) {
      window.location.href = '/account/signin';
      return;
    }
    addToCartMutation.mutate({ menu_item_id: menuItem.id });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-2xl font-bold text-orange-600">FoodApp</h1>
            </div>
            
            <div className="flex items-center space-x-4">
              {user ? (
                <>
                  <button className="p-2 text-gray-600 hover:text-orange-600">
                    <Bell size={20} />
                  </button>
                  <a href="/cart" className="relative p-2 text-gray-600 hover:text-orange-600">
                    <ShoppingCart size={20} />
                    {cartItemCount > 0 && (
                      <span className="absolute -top-1 -right-1 bg-orange-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                        {cartItemCount}
                      </span>
                    )}
                  </a>
                  <div className="flex items-center space-x-2">
                    <User size={20} className="text-gray-600" />
                    <span className="text-sm text-gray-700">{user.name}</span>
                    <a href="/account/logout" className="text-sm text-orange-600 hover:text-orange-700">
                      Sign Out
                    </a>
                  </div>
                </>
              ) : (
                <div className="flex items-center space-x-4">
                  <a href="/account/signin" className="text-orange-600 hover:text-orange-700 font-medium">
                    Sign In
                  </a>
                  <a href="/account/signup" className="bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600">
                    Sign Up
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-r from-orange-500 to-red-500 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl font-bold mb-4">Delicious Food Delivered</h2>
          <p className="text-xl mb-8">Order your favorite meals from the comfort of your home</p>
          
          {/* Search Bar */}
          <div className="max-w-md mx-auto relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Search for food..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-orange-300"
            />
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Categories */}
        <section className="mb-8">
          <h3 className="text-2xl font-bold text-gray-900 mb-6">Categories</h3>
          <div className="flex flex-wrap gap-4">
            <button
              onClick={() => setSelectedCategory('')}
              className={`px-6 py-3 rounded-full font-medium transition-colors ${
                selectedCategory === '' 
                  ? 'bg-orange-500 text-white' 
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-orange-50'
              }`}
            >
              All
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => setSelectedCategory(category.id.toString())}
                className={`px-6 py-3 rounded-full font-medium transition-colors ${
                  selectedCategory === category.id.toString()
                    ? 'bg-orange-500 text-white'
                    : 'bg-white text-gray-700 border border-gray-300 hover:bg-orange-50'
                }`}
              >
                {category.name}
              </button>
            ))}
          </div>
        </section>

        {/* Menu Items */}
        <section>
          <h3 className="text-2xl font-bold text-gray-900 mb-6">Menu</h3>
          {menuLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white rounded-lg shadow-md p-6 animate-pulse">
                  <div className="bg-gray-300 h-48 rounded-lg mb-4"></div>
                  <div className="bg-gray-300 h-4 rounded mb-2"></div>
                  <div className="bg-gray-300 h-3 rounded mb-4"></div>
                  <div className="bg-gray-300 h-6 rounded w-20"></div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {menuItems.map((item) => (
                <div key={item.id} className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow">
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="w-full h-48 object-cover"
                  />
                  <div className="p-6">
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="text-lg font-semibold text-gray-900">{item.name}</h4>
                      <span className="text-lg font-bold text-orange-600">${item.price}</span>
                    </div>
                    <p className="text-gray-600 text-sm mb-4">{item.description}</p>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center text-sm text-gray-500">
                        <span>{item.preparation_time} min</span>
                      </div>
                      <button
                        onClick={() => handleAddToCart(item)}
                        disabled={addToCartMutation.isLoading}
                        className="bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600 transition-colors disabled:opacity-50 flex items-center space-x-2"
                      >
                        <Plus size={16} />
                        <span>Add to Cart</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Floating Cart Button */}
      {user && cartItemCount > 0 && (
        <a
          href="/cart"
          className="fixed bottom-6 right-6 bg-orange-500 text-white p-4 rounded-full shadow-lg hover:bg-orange-600 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <ShoppingCart size={24} />
            <span className="font-medium">${cartTotal.toFixed(2)}</span>
            <span className="bg-white text-orange-500 rounded-full px-2 py-1 text-sm font-bold">
              {cartItemCount}
            </span>
          </div>
        </a>
      )}
    </div>
  );
}