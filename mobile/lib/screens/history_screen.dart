import 'package:flutter/material.dart';
import '../core/api_client.dart';
import '../core/status_labels.dart';
import '../models/driver_models.dart';
import '../widgets/empty_state.dart';
import 'order_detail_screen.dart';

class HistoryScreen extends StatefulWidget {
  final DriverApiClient apiClient;

  const HistoryScreen({super.key, required this.apiClient});

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  final _searchController = TextEditingController();
  String? _statusFilter;
  List<DriverOrder> _orders = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final params = <String, String>{'limit': '50'};
    if (_searchController.text.trim().isNotEmpty) {
      params['search'] = _searchController.text.trim();
    }
    if (_statusFilter != null && _statusFilter!.isNotEmpty) {
      params['status'] = _statusFilter!;
    }
    final query = Uri(queryParameters: params).query;

    try {
      final json = await widget.apiClient.get('/driver-app/orders?$query') as Map<String, dynamic>;
      final items = (json['items'] as List<dynamic>? ?? [])
          .map((e) => DriverOrder.fromJson(e as Map<String, dynamic>))
          .toList();
      setState(() => _orders = items);
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'تعذر تحميل سجل الطلبات.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
          child: Column(
            children: [
              TextField(
                controller: _searchController,
                textInputAction: TextInputAction.search,
                onSubmitted: (_) => _load(),
                decoration: InputDecoration(
                  hintText: 'بحث برقم الطلب أو اسم العميل...',
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon: IconButton(
                    icon: const Icon(Icons.refresh),
                    onPressed: _load,
                  ),
                ),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: _statusFilter ?? '',
                decoration: const InputDecoration(labelText: 'تصفية حسب الحالة'),
                items: [
                  const DropdownMenuItem(value: '', child: Text('جميع الحالات')),
                  ...kDriverWorkflowStatuses.map(
                    (code) => DropdownMenuItem(
                      value: code,
                      child: Text(statusMetaFor(code).labelAr),
                    ),
                  ),
                ],
                onChanged: (value) {
                  setState(() => _statusFilter = value == '' ? null : value);
                  _load();
                },
              ),
            ],
          ),
        ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _error != null
                  ? Center(child: Text(_error!))
                  : _orders.isEmpty
                      ? const EmptyStateWidget(
                          icon: Icons.history,
                          title: 'لا توجد طلبات مطابقة',
                          description: 'جرّب تغيير البحث أو حالة التصفية.',
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: _orders.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 10),
                          itemBuilder: (context, index) {
                            final order = _orders[index];
                            final meta = statusMetaFor(order.status);
                            return Card(
                              child: ListTile(
                                title: Text(
                                  order.orderCode,
                                  textDirection: TextDirection.ltr,
                                  style: const TextStyle(fontWeight: FontWeight.bold),
                                ),
                                subtitle: Text('${order.customerName} — ${meta.labelAr}'),
                                trailing: Text(
                                  '${order.driverCommission.toStringAsFixed(0)} ر.ي',
                                  style: const TextStyle(fontWeight: FontWeight.w700),
                                ),
                                onTap: () => Navigator.push(
                                  context,
                                  MaterialPageRoute(
                                    builder: (_) => OrderDetailScreen(
                                      apiClient: widget.apiClient,
                                      orderId: order.id,
                                    ),
                                  ),
                                ),
                              ),
                            );
                          },
                        ),
        ),
      ],
    );
  }
}
