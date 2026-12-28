import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/api_client.dart';
import '../core/status_labels.dart';
import '../models/driver_models.dart';

class OrderDetailScreen extends StatefulWidget {
  final DriverApiClient apiClient;
  final String orderId;

  const OrderDetailScreen({
    super.key,
    required this.apiClient,
    required this.orderId,
  });

  @override
  State<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends State<OrderDetailScreen> {
  final _noteController = TextEditingController();
  DriverOrder? _order;
  bool _loading = true;
  bool _updating = false;
  bool _changed = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _noteController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final json = await widget.apiClient.get('/driver-app/orders/${widget.orderId}');
      setState(() => _order = DriverOrder.fromJson(json as Map<String, dynamic>));
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'تعذر تحميل تفاصيل الطلب.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _updateStatus(String nextStatus) async {
    setState(() {
      _updating = true;
      _error = null;
    });
    try {
      final json = await widget.apiClient.patch(
        '/driver-app/orders/${widget.orderId}/status',
        body: {
          'status': nextStatus,
          if (_noteController.text.trim().isNotEmpty)
            'deliveryNote': _noteController.text.trim(),
        },
      );
      _noteController.clear();
      setState(() {
        _order = DriverOrder.fromJson(json as Map<String, dynamic>);
        _changed = true;
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('تم تحديث الحالة إلى: ${statusMetaFor(nextStatus).labelAr}')),
        );
      }
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'تعذر تحديث حالة الطلب.');
    } finally {
      if (mounted) setState(() => _updating = false);
    }
  }

  Future<void> _callCustomer(String phone) async {
    final uri = Uri(scheme: 'tel', path: phone.replaceAll(RegExp(r'\s+'), ''));
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri);
    }
  }

  Future<void> _openWhatsApp(String phone) async {
    final digits = phone.replaceAll(RegExp(r'[^0-9]'), '');
    final uri = Uri.parse('https://wa.me/$digits');
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    final order = _order;
    final theme = Theme.of(context);

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) Navigator.pop(context, _changed);
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text(order?.orderCode ?? 'تفاصيل الطلب'),
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : order == null
                ? Center(child: Text(_error ?? 'الطلب غير موجود.'))
                : ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      if (_error != null) ...[
                        Container(
                          padding: const EdgeInsets.all(12),
                          margin: const EdgeInsets.only(bottom: 12),
                          decoration: BoxDecoration(
                            color: theme.colorScheme.errorContainer,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(_error!),
                        ),
                      ],
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'الحالة الحالية: ${statusMetaFor(order.status).labelAr}',
                                style: theme.textTheme.titleMedium?.copyWith(
                                  fontWeight: FontWeight.bold,
                                  color: statusMetaFor(order.status).color,
                                ),
                              ),
                              const SizedBox(height: 12),
                              _DetailRow(label: 'العميل', value: order.customerName),
                              _DetailRow(label: 'هاتف العميل', value: order.customerPhone),
                              _DetailRow(label: 'المتجر', value: order.storeName),
                              _DetailRow(label: 'الاستلام', value: order.pickupAddress),
                              _DetailRow(label: 'التوصيل', value: order.deliveryAddress),
                              _DetailRow(label: 'الفئة', value: order.category),
                              _DetailRow(
                                label: 'رسوم التوصيل',
                                value: '${order.deliveryFee.toStringAsFixed(0)} ر.ي',
                              ),
                              _DetailRow(
                                label: 'عمولتك',
                                value: '${order.driverCommission.toStringAsFixed(0)} ر.ي',
                              ),
                              _DetailRow(
                                label: 'طريقة الدفع',
                                value: paymentMethodLabel(order.paymentMethod),
                              ),
                              if (order.deliveryInstructions != null &&
                                  order.deliveryInstructions!.isNotEmpty) ...[
                                const Divider(height: 20),
                                Text(
                                  'ملاحظات / تعليمات التوصيل:',
                                  style: theme.textTheme.bodySmall?.copyWith(
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(order.deliveryInstructions!),
                              ],
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: () => _callCustomer(order.customerPhone),
                              icon: const Icon(Icons.phone_outlined),
                              label: const Text('اتصال بالعميل'),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: () => _openWhatsApp(order.customerPhone),
                              icon: const Icon(Icons.chat_outlined),
                              label: const Text('واتساب العميل'),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'تحديث حالة الطلب (مسار 8 خطوات)',
                                style: theme.textTheme.titleSmall?.copyWith(
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              const SizedBox(height: 10),
                              TextField(
                                controller: _noteController,
                                maxLines: 2,
                                decoration: const InputDecoration(
                                  labelText: 'ملاحظة تسليم اختيارية',
                                  hintText: 'مثال: تم التسليم عند البوابة الرئيسية',
                                ),
                              ),
                              const SizedBox(height: 12),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: kDriverWorkflowStatuses.map((code) {
                                  final meta = statusMetaFor(code);
                                  final isCurrent = order.status == code;
                                  return ChoiceChip(
                                    label: Text(meta.labelAr),
                                    selected: isCurrent,
                                    onSelected: _updating || isCurrent
                                        ? null
                                        : (_) => _updateStatus(code),
                                  );
                                }).toList(),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
      ),
    );
  }
}

class _DetailRow extends StatelessWidget {
  final String label;
  final String value;

  const _DetailRow({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 100,
            child: Text(
              '$label:',
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
            ),
          ),
        ],
      ),
    );
  }
}
