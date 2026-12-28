import 'package:flutter/material.dart';
import '../core/api_client.dart';
import '../models/driver_models.dart';
import '../widgets/empty_state.dart';

class FinanceScreen extends StatefulWidget {
  final DriverApiClient apiClient;

  const FinanceScreen({super.key, required this.apiClient});

  @override
  State<FinanceScreen> createState() => _FinanceScreenState();
}

class _FinanceScreenState extends State<FinanceScreen> {
  DriverFinanceSummary? _finance;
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
      final json = await widget.apiClient.get('/driver-app/finance');
      setState(() => _finance = DriverFinanceSummary.fromJson(json as Map<String, dynamic>));
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'تعذر تحميل السجل المالي.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final fin = _finance;
    final theme = Theme.of(context);

    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) {
      return Center(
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
      );
    }
    if (fin == null) return const SizedBox.shrink();

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'ملخص حسابك المالي',
                    style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 12),
                  _FinanceRow(
                    label: 'التوصيلات المكتملة',
                    value: '${fin.totalDeliveries}',
                  ),
                  _FinanceRow(
                    label: 'إجمالي الرسوم المحصّلة',
                    value: '${fin.totalFeesCollected.toStringAsFixed(0)} ${fin.currency}',
                  ),
                  _FinanceRow(
                    label: 'إجمالي أرباحك (العمولات)',
                    value: '${fin.totalDriverCommission.toStringAsFixed(0)} ${fin.currency}',
                    valueColor: const Color(0xFF059669),
                  ),
                  _FinanceRow(
                    label: 'المبالغ المسلّمة للشركة',
                    value: '${fin.totalSubmitted.toStringAsFixed(0)} ${fin.currency}',
                  ),
                  const Divider(height: 20),
                  _FinanceRow(
                    label: 'الرصيد المتبقي للشركة',
                    value: '${fin.outstandingBalance.toStringAsFixed(0)} ${fin.currency}',
                    valueColor: fin.outstandingBalance > 0
                        ? const Color(0xFFDC2626)
                        : const Color(0xFF059669),
                    isBold: true,
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            'سجل التسويات',
            style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          if (fin.settlements.isEmpty)
            const EmptyStateWidget(
              icon: Icons.receipt_long_outlined,
              title: 'لا توجد تسويات مسجلة بعد',
              description: 'عند تسجيل تسوية نقدية من الإدارة ستظهر هنا تلقائياً.',
            )
          else
            ...fin.settlements.map(
              (s) => Card(
                margin: const EdgeInsets.only(bottom: 10),
                child: ListTile(
                  leading: const Icon(Icons.payments_outlined),
                  title: Text(
                    'مسلّم: ${s.amountSubmitted.toStringAsFixed(0)} ${fin.currency}',
                    style: const TextStyle(fontWeight: FontWeight.bold),
                  ),
                  subtitle: Text(
                    'المتبقي بعدها: ${s.remainingBalance.toStringAsFixed(0)} ${fin.currency}'
                    '${s.notes != null && s.notes!.isNotEmpty ? '\n${s.notes}' : ''}',
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _FinanceRow extends StatelessWidget {
  final String label;
  final String value;
  final Color? valueColor;
  final bool isBold;

  const _FinanceRow({
    required this.label,
    required this.value,
    this.valueColor,
    this.isBold = false,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label),
          Text(
            value,
            style: TextStyle(
              fontWeight: isBold ? FontWeight.w800 : FontWeight.w700,
              color: valueColor,
            ),
          ),
        ],
      ),
    );
  }
}
