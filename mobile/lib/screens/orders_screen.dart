import 'package:flutter/material.dart';
import '../core/api_client.dart';
import '../core/status_labels.dart';
import '../models/driver_models.dart';
import '../widgets/empty_state.dart';
import 'order_detail_screen.dart';

class OrdersScreen extends StatefulWidget {
  final DriverApiClient apiClient;

  const OrdersScreen({super.key, required this.apiClient});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  List<DriverOrder> _orders = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final json = await widget.apiClient.get('/driver-app/orders?limit=50') as Map<String, dynamic>;
      final items = (json['items'] as List<dynamic>? ?? [])
          .map((e) => DriverOrder.fromJson(e as Map<String, dynamic>))
          .where((o) =>
              o.status != 'DELIVERED' &&
              o.status != 'CANCELLED' &&
              o.status != 'RETURNED')
          .toList();
      setState(() => _orders = items);
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'تعذر تحميل الطلبات المعيّنة.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(_error!),
              const SizedBox(height: 12),
              FilledButton.icon(
                onPressed: _load,
                icon: const Icon(Icons.refresh),
                label: const Text('إعادة المحاولة'),
              ),
            ],
          ),
        ),
      );
    }
    if (_orders.isEmpty) {
      return RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          children: const [
            SizedBox(height: 80),
            EmptyStateWidget(
              icon: Icons.inbox_outlined,
              title: 'لا توجد طلبات نشطة حالياً',
              description: 'عندما تعيّن لك الإدارة طلباً جديداً سيظهر هنا مباشرة.',
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _orders.length,
        separatorBuilder: (_, __) => const SizedBox(height: 12),
        itemBuilder: (context, index) {
          final order = _orders[index];
          final meta = statusMetaFor(order.status);
          return Card(
            child: ListTile(
              contentPadding: const EdgeInsets.all(14),
              onTap: () async {
                final updated = await Navigator.push<bool>(
                  context,
                  MaterialPageRoute(
                    builder: (_) => OrderDetailScreen(
                      apiClient: widget.apiClient,
                      orderId: order.id,
                    ),
                  ),
                );
                if (updated == true) _load();
              },
              title: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    order.orderCode,
                    textDirection: TextDirection.ltr,
                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: meta.color.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      meta.labelAr,
                      style: TextStyle(
                        color: meta.color,
                        fontWeight: FontWeight.w700,
                        fontSize: 11,
                      ),
                    ),
                  ),
                ],
              ),
              subtitle: Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('${order.customerName} • ${order.storeName}'),
                    const SizedBox(height: 4),
                    Text(
                      order.deliveryAddress,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
