import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'core/api_client.dart';
import 'core/theme.dart';
import 'core/token_storage.dart';
import 'screens/home_shell.dart';
import 'screens/login_screen.dart';
import 'state/auth_controller.dart';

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
  ThemeMode _themeMode = ThemeMode.light;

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
