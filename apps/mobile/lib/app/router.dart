import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../data/models/punch.dart';
import '../features/auth/presentation/login_screen.dart';
import '../features/auth/presentation/otp_screen.dart';
import '../features/auth/presentation/permissions_screen.dart';
import '../features/auth/presentation/profile_setup_screen.dart';
import '../features/auth/presentation/splash_screen.dart';
import '../features/auth/providers/auth_provider.dart';
import '../features/gallery/presentation/widget_gallery_screen.dart';
import '../features/history/presentation/history_screen.dart';
import '../features/home/presentation/home_screen.dart';
import '../features/leaves/presentation/leaves_screen.dart';
import '../features/profile/presentation/profile_screen.dart';
import '../features/punch/presentation/punch_success_screen.dart';
import '../features/punch/presentation/selfie_screen.dart';
import '../features/today/presentation/today_screen.dart';

final GlobalKey<NavigatorState> _rootNavigatorKey =
    GlobalKey<NavigatorState>(debugLabel: 'root');

String? _redirectRoute(
  Ref? ref,
  BuildContext context,
  GoRouterState state,
) {
  try {
    final authState = ref != null
        ? ref.read(authProvider)
        : ProviderScope.containerOf(context, listen: false).read(authProvider);
    final loc = state.matchedLocation;

    const publicRoutes = <String>{
      '/splash',
      '/login',
      '/otp',
      '/permissions',
      '/gallery',
    };

    if (!authState.isAuthenticated && !publicRoutes.contains(loc)) {
      return authState.hasPendingErpOtp ? '/otp' : '/login';
    }

    if (authState.isAuthenticated &&
        authState.isLiveErpSession &&
        !authState.profileCompleted) {
      if (loc != '/profile-setup' && loc != '/login' && loc != '/splash') {
        return '/profile-setup';
      }
    }

    if (authState.isAuthenticated &&
        authState.profileCompleted &&
        loc == '/profile-setup') {
      return authState.hasCompletedPermissions ? '/home' : '/permissions';
    }

    return null;
  } catch (_) {
    return null;
  }
}

class _RouterRefreshNotifier extends ChangeNotifier {
  void ping() => notifyListeners();
}

final appRouterProvider = Provider<GoRouter>((ref) {
  final refreshNotifier = _RouterRefreshNotifier();
  ref.listen<AuthState>(authProvider, (prev, next) {
    if (prev?.isAuthenticated != next.isAuthenticated ||
        prev?.profileCompleted != next.profileCompleted ||
        prev?.hasPendingErpOtp != next.hasPendingErpOtp ||
        prev?.hasCompletedPermissions != next.hasCompletedPermissions) {
      refreshNotifier.ping();
    }
  });
  ref.onDispose(refreshNotifier.dispose);

  return GoRouter(
    navigatorKey: _rootNavigatorKey,
    initialLocation: '/splash',
    refreshListenable: refreshNotifier,
    redirect: (context, state) => _redirectRoute(ref, context, state),
    routes: _appRoutes,
  );
});

final GoRouter appRouter = GoRouter(
  navigatorKey: _rootNavigatorKey,
  initialLocation: '/splash',
  redirect: (context, state) => _redirectRoute(null, context, state),
  routes: _appRoutes,
);

final List<RouteBase> _appRoutes = <RouteBase>[
    GoRoute(
      path: '/splash',
      builder: (context, state) => const SplashScreen(),
    ),
    GoRoute(
      path: '/login',
      builder: (context, state) => const LoginScreen(),
    ),
    GoRoute(
      path: '/otp',
      builder: (context, state) => const OtpScreen(),
    ),
    GoRoute(
      path: '/profile-setup',
      builder: (context, state) => const ProfileSetupScreen(),
    ),
    GoRoute(
      path: '/permissions',
      builder: (context, state) => const PermissionsScreen(),
    ),
    GoRoute(
      path: '/leaves',
      parentNavigatorKey: _rootNavigatorKey,
      builder: (context, state) => const LeavesScreen(),
    ),
    GoRoute(
      path: '/gallery',
      parentNavigatorKey: _rootNavigatorKey,
      builder: (context, state) => const WidgetGalleryScreen(),
    ),
    GoRoute(
      path: '/punch/selfie',
      parentNavigatorKey: _rootNavigatorKey,
      builder: (context, state) {
        final typeStr = state.uri.queryParameters['type'];
        final punchType =
            typeStr == 'out' ? PunchType.punchOut : PunchType.punchIn;
        return SelfieScreen(punchType: punchType);
      },
    ),
    GoRoute(
      path: '/punch/success',
      parentNavigatorKey: _rootNavigatorKey,
      builder: (context, state) => const PunchSuccessScreen(),
    ),
    StatefulShellRoute.indexedStack(
      builder: (context, state, navigationShell) {
        return _ScaffoldWithNavBar(navigationShell: navigationShell);
      },
      branches: <StatefulShellBranch>[
        StatefulShellBranch(
          routes: <RouteBase>[
            GoRoute(
              path: '/home',
              builder: (context, state) => const HomeScreen(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: <RouteBase>[
            GoRoute(
              path: '/today',
              builder: (context, state) => const TodayScreen(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: <RouteBase>[
            GoRoute(
              path: '/history',
              builder: (context, state) => const HistoryScreen(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: <RouteBase>[
            GoRoute(
              path: '/profile',
              builder: (context, state) => const ProfileScreen(),
            ),
          ],
        ),
      ],
    ),
  ];

class _ScaffoldWithNavBar extends StatelessWidget {
  const _ScaffoldWithNavBar({
    required this.navigationShell,
  });

  final StatefulNavigationShell navigationShell;

  @override
  Widget build(BuildContext context) {
    // Android design principle: System back returns to Home if on another tab
    return PopScope(
      canPop: navigationShell.currentIndex == 0,
      onPopInvokedWithResult: (didPop, result) {
        if (!didPop && navigationShell.currentIndex != 0) {
          navigationShell.goBranch(0);
        }
      },
      child: Scaffold(
        body: navigationShell,
        bottomNavigationBar: NavigationBar(
          selectedIndex: navigationShell.currentIndex,
          onDestinationSelected: (index) {
            navigationShell.goBranch(
              index,
              initialLocation: index == navigationShell.currentIndex,
            );
          },
          destinations: const <NavigationDestination>[
            NavigationDestination(
              icon: Icon(Icons.home_outlined),
              selectedIcon: Icon(Icons.home),
              label: 'Home',
              tooltip: 'Home',
            ),
            NavigationDestination(
              icon: Icon(Icons.access_time_outlined),
              selectedIcon: Icon(Icons.access_time_filled),
              label: 'Today',
              tooltip: 'Today',
            ),
            NavigationDestination(
              icon: Icon(Icons.calendar_today_outlined),
              selectedIcon: Icon(Icons.calendar_month),
              label: 'History',
              tooltip: 'History',
            ),
            NavigationDestination(
              icon: Icon(Icons.person_outline),
              selectedIcon: Icon(Icons.person),
              label: 'Profile',
              tooltip: 'Profile',
            ),
          ],
        ),
      ),
    );
  }
}
