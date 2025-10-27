import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Clock, CheckCircle, Truck, Package, Star } from 'lucide-react';
import useUser from '@/utils/useUser';

export default function OrdersPage() {
  const [selectedStatus, setSelectedStatus] = useState('');
  const { data: user, loading: userLoading } = useUser();

  // Fetch orders
  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ['orders', selectedStatus],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedStatus) params.append('status', selectedStatus);
      
      const response = await fetch(`/api/orders?${params}`);
      if (!response.ok) throw new Error('Failed to fetch orders');
      return response.json();
    },
    enabled: !!user,
  });

  if (userLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Package size={64} className="text-gray-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Sign in to view your orders</h2>
          <p className="text-gray-600 mb-6">You need to be signed in to view your order history</p>
          <a href="/account/signin" className="bg-orange-500 text-white px-6 py-3 rounded-lg hover:bg-orange-600">
            Sign In
          </a>
        </div>
      </div>
    );
  }

  const orders = ordersData?.orders || [];

  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending':
        return <Clock className="text-yellow-500" size={20} />;
      case 'confirmed':
        return <CheckCircle className="text-blue-500" size={20} />;
      case 'preparing':
        return <Package className="text-orange-500" size={20} />;
      case 'ready':
        return <CheckCircle className="text-green-500" size={20} />;
      case 'delivered':
        return <Truck className="text-green-600" size={20} />;
      case 'cancelled':
        return <Clock className="text-red-500" size={20} />;
      default:
        return <Clock className="text-gray-500" size={20} />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'confirmed':
        return 'bg-blue-100 text-blue-800';
      case 'preparing':
        return 'bg-orange-100 text-orange-800';
      case 'ready':
        return 'bg-green-100 text-green-800';
      case 'delivered':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <a href="/" className="p-2 text-gray-600 hover:text-orange-600">
                <ArrowLeft size={20} />
              </a>
              <h1 className="text-2xl font-bold text-gray-900">My Orders</h1>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-700">{user.name}</span>
              <a href="/account/logout" className="text-sm text-orange-600 hover:text-orange-700">
                Sign Out
              </a>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Status Filter */}
        <div className="mb-6">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedStatus('')}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                selectedStatus === '' 
                  ? 'bg-orange-500 text-white' 
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-orange-50'
              }`}
            >
              All Orders
            </button>
            {['pending', 'confirmed', 'preparing', 'ready', 'delivered'].map((status) => (
              <button
                key={status}
                onClick={() => setSelectedStatus(status)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors capitalize ${
                  selectedStatus === status
                    ? 'bg-orange-500 text-white'
                    : 'bg-white text-gray-700 border border-gray-300 hover:bg-orange-50'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {/* Orders List */}
        {ordersLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading orders...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-12">
            <Package size={64} className="text-gray-400 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">No orders found</h2>
            <p className="text-gray-600 mb-6">
              {selectedStatus ? `No ${selectedStatus} orders found` : "You haven't placed any orders yet"}
            </p>
            <a href="/" className="bg-orange-500 text-white px-6 py-3 rounded-lg hover:bg-orange-600">
              Start Shopping
            </a>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => (
              <div key={order.id} className="bg-white rounded-lg shadow-md overflow-hidden">
                {/* Order Header */}
                <div className="p-6 border-b bg-gray-50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          Order #{order.id}
                        </h3>
                        <p className="text-sm text-gray-600">
                          Placed on {formatDate(order.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <span className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${getStatusColor(order.status)}`}>
                        {getStatusIcon(order.status)}
                        <span className="ml-2">{order.status}</span>
                      </span>
                      <span className="text-lg font-bold text-orange-600">
                        ${order.total_amount}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Order Items */}
                <div className="p-6">
                  <div className="space-y-4">
                    {order.items?.map((item) => (
                      <div key={item.id} className="flex items-center space-x-4">
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="w-16 h-16 object-cover rounded-lg"
                        />
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900">{item.name}</h4>
                          <p className="text-sm text-gray-600">
                            Quantity: {item.quantity} × ${item.price}
                          </p>
                          {item.special_instructions && (
                            <p className="text-sm text-gray-500 italic">
                              Note: {item.special_instructions}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="font-semibold">
                            ${(item.price * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Delivery Info */}
                  <div className="mt-6 pt-6 border-t">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <h4 className="font-medium text-gray-900 mb-2">Delivery Address</h4>
                        <p className="text-sm text-gray-600">{order.delivery_address}</p>
                        <p className="text-sm text-gray-600">Phone: {order.phone}</p>
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900 mb-2">Order Status</h4>
                        <div className="flex items-center space-x-2">
                          {getStatusIcon(order.status)}
                          <span className="text-sm text-gray-600 capitalize">
                            {order.status === 'delivered' ? 'Order delivered' :
                             order.status === 'ready' ? 'Ready for pickup/delivery' :
                             order.status === 'preparing' ? 'Being prepared' :
                             order.status === 'confirmed' ? 'Order confirmed' :
                             'Order placed'}
                          </span>
                        </div>
                        {order.estimated_delivery && (
                          <p className="text-sm text-gray-600 mt-1">
                            Estimated delivery: {formatDate(order.estimated_delivery)}
                          </p>
                        )}
                      </div>
                    </div>

                    {order.notes && (
                      <div className="mt-4">
                        <h4 className="font-medium text-gray-900 mb-2">Special Instructions</h4>
                        <p className="text-sm text-gray-600">{order.notes}</p>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="mt-6 pt-6 border-t flex justify-between items-center">
                    <div className="flex space-x-3">
                      {order.status === 'delivered' && (
                        <button className="flex items-center space-x-2 text-orange-600 hover:text-orange-700">
                          <Star size={16} />
                          <span className="text-sm">Leave Review</span>
                        </button>
                      )}
                    </div>
                    <div className="flex space-x-3">
                      <button className="text-sm text-gray-600 hover:text-gray-800">
                        Order Again
                      </button>
                      {order.payment_status !== 'completed' && order.status !== 'cancelled' && (
                        <a
                          href={`/checkout/${order.id}`}
                          className="bg-orange-500 text-white px-4 py-2 rounded-lg text-sm hover:bg-orange-600"
                        >
                          Complete Payment
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}