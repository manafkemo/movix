import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:open_filex/open_filex.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:path_provider/path_provider.dart';

class AppReleaseInfo {
  final String latestVersion;
  final String currentVersion;
  final String releaseNotes;
  final String apkDownloadUrl;
  final String apkFileName;

  const AppReleaseInfo({
    required this.latestVersion,
    required this.currentVersion,
    required this.releaseNotes,
    required this.apkDownloadUrl,
    required this.apkFileName,
  });
}

/// Strips leading `mobile-v`, `mobile-`, `v`, or `V` prefixes from Git tags.
String normalizeVersion(String raw) {
  var v = raw.trim();
  if (v.toLowerCase().startsWith('mobile-v')) {
    v = v.substring(8);
  } else if (v.toLowerCase().startsWith('mobile-')) {
    v = v.substring(7);
  } else if (v.toLowerCase().startsWith('v')) {
    v = v.substring(1);
  }
  return v.split('+').first.trim();
}

/// Compares two semantic version strings (e.g., `1.2.0` vs `1.1.9`).
/// Returns true only when [latest] is strictly greater than [current].
bool isNewerVersion(String latest, String current) {
  final latestParts = normalizeVersion(latest)
      .split('.')
      .map((p) => int.tryParse(p.replaceAll(RegExp(r'[^0-9]'), '')) ?? 0)
      .toList();
  final currentParts = normalizeVersion(current)
      .split('.')
      .map((p) => int.tryParse(p.replaceAll(RegExp(r'[^0-9]'), '')) ?? 0)
      .toList();

  final maxLen = latestParts.length > currentParts.length
      ? latestParts.length
      : currentParts.length;

  for (var i = 0; i < maxLen; i++) {
    final l = i < latestParts.length ? latestParts[i] : 0;
    final c = i < currentParts.length ? currentParts[i] : 0;
    if (l > c) return true;
    if (l < c) return false;
  }
  return false;
}

class AppUpdaterService {
  static const String latestReleaseApiUrl =
      'https://api.github.com/repos/manafkemo/movix/releases/latest';

  final Dio _dio;

  AppUpdaterService([Dio? dio])
      : _dio = dio ??
            Dio(
              BaseOptions(
                connectTimeout: const Duration(seconds: 10),
                receiveTimeout: const Duration(seconds: 60),
                headers: const {
                  'Accept': 'application/vnd.github+json',
                },
              ),
            );

  /// Returns release metadata if a newer Android APK is available on GitHub Releases.
  /// Returns `null` on web/non-Android, offline errors, or when already up to date.
  Future<AppReleaseInfo?> checkForUpdate() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return null;
    }

    try {
      final packageInfo = await PackageInfo.fromPlatform();
      final currentVersion = packageInfo.version;

      final response = await _dio.get<Map<String, dynamic>>(latestReleaseApiUrl);
      final data = response.data;
      if (data == null) return null;

      final tagName = (data['tag_name'] as String?) ?? '';
      if (tagName.isEmpty || !isNewerVersion(tagName, currentVersion)) {
        return null;
      }

      final assets = (data['assets'] as List<dynamic>? ?? []);
      Map<String, dynamic>? apkAsset;
      for (final raw in assets) {
        if (raw is Map<String, dynamic>) {
          final name = (raw['name'] as String?)?.toLowerCase() ?? '';
          if (name.endsWith('.apk')) {
            apkAsset = raw;
            break;
          }
        }
      }

      if (apkAsset == null) return null;
      final downloadUrl = apkAsset['browser_download_url'] as String?;
      final fileName = (apkAsset['name'] as String?) ?? 'movix-driver-update.apk';
      if (downloadUrl == null || downloadUrl.isEmpty) return null;

      return AppReleaseInfo(
        latestVersion: normalizeVersion(tagName),
        currentVersion: currentVersion,
        releaseNotes: ((data['body'] as String?) ?? '').trim(),
        apkDownloadUrl: downloadUrl,
        apkFileName: fileName,
      );
    } catch (_) {
      return null;
    }
  }

  /// Downloads the APK to the temporary directory with progress callback `(received, total)`.
  Future<String> downloadApk({
    required AppReleaseInfo release,
    required void Function(int received, int total) onProgress,
    CancelToken? cancelToken,
  }) async {
    final tempDir = await getTemporaryDirectory();
    final filePath = '${tempDir.path}/${release.apkFileName}';

    await _dio.download(
      release.apkDownloadUrl,
      filePath,
      cancelToken: cancelToken,
      onReceiveProgress: onProgress,
    );

    return filePath;
  }

  /// Opens the downloaded APK with the Android package installer.
  /// Returns an Arabic error message when permission or opening fails, or `null` on success.
  Future<String?> openApkInstaller(String filePath) async {
    try {
      final result = await OpenFilex.open(
        filePath,
        type: 'application/vnd.android.package-archive',
      );
      if (result.type == ResultType.done) {
        return null;
      }
      if (result.type == ResultType.permissionDenied) {
        return 'يرجى السماح بتثبيت التطبيقات من مصادر غير معروفة لهذا التطبيق من إعدادات أندرويد ثم إعادة المحاولة.';
      }
      return 'تعذر فتح مثبت التحديث: ${result.message}';
    } catch (_) {
      return 'تعذر تشغيل مثبت ملف APK. تأكد من منح صلاحية تثبيت التطبيقات من مصادر غير معروفة.';
    }
  }
}
