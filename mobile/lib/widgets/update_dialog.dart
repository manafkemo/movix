import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../core/app_updater_service.dart';

Future<void> showAppUpdateDialog(
  BuildContext context, {
  required AppReleaseInfo release,
  required AppUpdaterService updaterService,
}) async {
  await showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (dialogContext) => Directionality(
      textDirection: TextDirection.rtl,
      child: _AppUpdateDialogContent(
        release: release,
        updaterService: updaterService,
      ),
    ),
  );
}

class _AppUpdateDialogContent extends StatefulWidget {
  final AppReleaseInfo release;
  final AppUpdaterService updaterService;

  const _AppUpdateDialogContent({
    required this.release,
    required this.updaterService,
  });

  @override
  State<_AppUpdateDialogContent> createState() => _AppUpdateDialogContentState();
}

class _AppUpdateDialogContentState extends State<_AppUpdateDialogContent> {
  final CancelToken _cancelToken = CancelToken();
  bool _downloading = false;
  double _progress = 0;
  int _received = 0;
  int _total = 0;
  String? _error;

  @override
  void dispose() {
    if (!_cancelToken.isCancelled) {
      _cancelToken.cancel();
    }
    super.dispose();
  }

  Future<void> _startUpdate() async {
    setState(() {
      _downloading = true;
      _error = null;
      _progress = 0;
      _received = 0;
      _total = 0;
    });

    try {
      final path = await widget.updaterService.downloadApk(
        release: widget.release,
        cancelToken: _cancelToken,
        onProgress: (received, total) {
          if (!mounted) return;
          setState(() {
            _received = received;
            _total = total;
            _progress = total > 0 ? (received / total).clamp(0.0, 1.0) : 0.0;
          });
        },
      );

      if (!mounted) return;
      final openError = await widget.updaterService.openApkInstaller(path);
      if (!mounted) return;

      if (openError != null) {
        setState(() {
          _downloading = false;
          _error = openError;
        });
      } else {
        Navigator.of(context).pop();
      }
    } on DioException catch (e) {
      if (CancelToken.isCancel(e)) return;
      if (!mounted) return;
      setState(() {
        _downloading = false;
        _error = 'تعذر تنزيل التحديث. تحقق من الاتصال بالإنترنت وحاول مرة أخرى.';
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _downloading = false;
        _error = 'حدث خطأ غير متوقع أثناء تنزيل التحديث.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final percent = (_progress * 100).round();
    final receivedMb = (_received / (1024 * 1024)).toStringAsFixed(1);
    final totalMb = _total > 0 ? (_total / (1024 * 1024)).toStringAsFixed(1) : null;

    return AlertDialog(
      title: Row(
        children: [
          Icon(Icons.system_update_outlined, color: theme.colorScheme.primary),
          const SizedBox(width: 8),
          Expanded(
            child: Text('تحديث جديد متاح (${widget.release.latestVersion})'),
          ),
        ],
      ),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'الإصدار الحالي: ${widget.release.currentVersion}',
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
            if (!_downloading && widget.release.releaseNotes.isNotEmpty) ...[
              const SizedBox(height: 12),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.5),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  widget.release.releaseNotes,
                  style: theme.textTheme.bodySmall,
                ),
              ),
            ],
            if (_downloading) ...[
              const SizedBox(height: 16),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('جاري تنزيل التحديث...', style: TextStyle(fontSize: 13)),
                  Text(
                    _total > 0 ? '$percent%' : '$receivedMb MB',
                    textDirection: TextDirection.ltr,
                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              LinearProgressIndicator(
                value: _total > 0 ? _progress : null,
                minHeight: 8,
                borderRadius: BorderRadius.circular(8),
              ),
              const SizedBox(height: 6),
              Text(
                totalMb != null ? '$receivedMb MB / $totalMb MB' : '$receivedMb MB',
                textDirection: TextDirection.ltr,
                style: theme.textTheme.bodySmall,
              ),
            ],
            if (_error != null) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: theme.colorScheme.errorContainer,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  _error!,
                  style: TextStyle(
                    color: theme.colorScheme.onErrorContainer,
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
      actions: _downloading
          ? [
              TextButton(
                onPressed: () {
                  _cancelToken.cancel();
                  Navigator.of(context).pop();
                },
                child: const Text('إلغاء'),
              ),
            ]
          : [
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text('لاحقاً'),
              ),
              FilledButton.icon(
                onPressed: _startUpdate,
                icon: const Icon(Icons.download_outlined, size: 18),
                label: Text(_error != null ? 'إعادة المحاولة' : 'تحديث الآن'),
              ),
            ],
    );
  }
}
