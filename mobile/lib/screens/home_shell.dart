import 'package:flutter/material.dart';
import '../state/auth_controller.dart';
import 'dashboard_screen.dart';
import 'finance_screen.dart';
import 'history_screen.dart';
import 'orders_screen.dart';

class HomeShell extends StatefulWidget {
  final DriverAuthController authController;
  final VoidCallback onToggleTheme;
  final bool isDark;

  const HomeShell({
    super.key,
    required this.authController,
    required this.onToggleTheme,
    required this.isDark,
  });

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;

  static const _titles = [
    'موفيكس للسائقين',
    'طلباتي النشطة',
    'سجل الطلبات',
    'الأرباح والمالية',
  ];

  @override
  Widget build(BuildContext context) {
    final driver = widget.authController.driver!;
    final api = widget.authController.apiClient;

    final pages = [
      DashboardScreen(
        apiClient: api,
        driver: driver,
        onOpenOrders: () => setState(() => _index = 1),
        onOpenFinance: () => setState(() => _index = 3),
      ),
      OrdersScreen(apiClient: api),
      HistoryScreen(apiClient: api),
      FinanceScreen(apiClient: api),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Text(_titles[_index]),
        actions: [
          IconButton(
            tooltip: widget.isDark ? 'الوضع الفاتح' : 'الوضع الداكن',
            icon: Icon(widget.isDark ? Icons.light_mode_outlined : Icons.dark_mode_outlined),
            onPressed: widget.onToggleTheme,
          ),
          IconButton(
            tooltip: 'تسجيل الخروج',
            icon: const Icon(Icons.logout),
            onPressed: () => widget.authController.logout(),
          ),
        ],
      ),
      body: pages[_index],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.dashboard_outlined),
            label: 'الرئيسية',
          ),
          NavigationDestination(
            icon: Icon(Icons.local_shipping_outlined),
            label: 'طلباتي',
          ),
          NavigationDestination(
            icon: Icon(Icons.history),
            label: 'السجل',
          ),
          NavigationDestination(
            icon: Icon(Icons.account_balance_wallet_outlined),
            label: 'المالية',
          ),
        ],
      ),
    );
  }
}
