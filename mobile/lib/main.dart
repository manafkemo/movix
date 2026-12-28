import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'core/api_client.dart';
import 'core/app_updater_service.dart';
import 'core/theme.dart';
import 'core/token_storage.dart';
import 'screens/home_shell.dart';
import 'screens/login_screen.dart';
import 'state/auth_controller.dart';
import 'widgets/update_dialog.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final authController = DriverAuthController(
    apiClient: DriverApiClient(),
    tokenStorage: const TokenStorage(),
  );
  authController.bootstrap();
  runApp(MovixDriverApp(authController: authController));
}

class MovixDriverApp extends StatefulWidget {
  final DriverAuthController authController;

  const MovixDriverApp({super.key, required this.authController});

  @override
  State<MovixDriverApp> createState() => _MovixDriverAppState();
}

class _MovixDriverAppState extends State<MovixDriverApp> {
  final GlobalKey<NavigatorState> _navigatorKey = GlobalKey<NavigatorState>();
  final AppUpdaterService _updaterService = AppUpdaterService();
  ThemeMode _themeMode = ThemeMode.light;
  bool _checkedUpdate = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _checkForUpdateOnce());
  }

  Future<void> _checkForUpdateOnce() async {
    if (_checkedUpdate) return;
    _checkedUpdate = true;

    final release = await _updaterService.checkForUpdate();
    if (release == null || !mounted) return;

    final navContext = _navigatorKey.currentContext;
    if (navContext == null || !navContext.mounted) return;

    await showAppUpdateDialog(
      navContext,
      release: release,
      updaterService: _updaterService,
    );
  }

  void _toggleTheme() {
    setState(() {
      _themeMode = _themeMode == ThemeMode.light ? ThemeMode.dark : ThemeMode.light;
    });
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.authController,
      builder: (context, _) {
        return MaterialApp(
          navigatorKey: _navigatorKey,
          title: 'موفيكس للسائقين',
          debugShowCheckedModeBanner: false,
          locale: const Locale('ar'),
          supportedLocales: const [Locale('ar'), Locale('en')],
          localizationsDelegates: const [
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          theme: MovixTheme.light(),
          darkTheme: MovixTheme.dark(),
          themeMode: _themeMode,
          home: widget.authController.isBootstrapping
              ? const Scaffold(body: Center(child: CircularProgressIndicator()))
              : widget.authController.isAuthenticated
                  ? HomeShell(
                      authController: widget.authController,
                      onToggleTheme: _toggleTheme,
                      isDark: _themeMode == ThemeMode.dark,
                    )
                  : LoginScreen(authController: widget.authController),
        );
      },
    );
  }
}
