import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { FirestoreErrorInfo } from '../firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isFirestorePermissionError: boolean;
  operationSummary?: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isFirestorePermissionError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const rawMsg = error?.message || '应用遇到了意外错误';
    try {
      const parsed = JSON.parse(rawMsg) as Partial<FirestoreErrorInfo>;
      if (parsed && typeof parsed.error === 'string' && 'operationType' in parsed) {
        const isPerm =
          parsed.error.toLowerCase().includes('permission') ||
          parsed.error.toLowerCase().includes('insufficient');
        return {
          hasError: true,
          message: isPerm
            ? '当前账号暂无权限访问或同步该云端数据，请重新登录 Google 账号后重试。'
            : `云端数据同步异常：${parsed.error}`,
          isFirestorePermissionError: isPerm,
          operationSummary: `${parsed.operationType ?? 'read'} · ${parsed.path ?? ''}`,
        };
      }
    } catch {
      // Non-JSON runtime error
    }

    return {
      hasError: true,
      message: rawMsg,
      isFirestorePermissionError: false,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught error:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--tx)] flex items-center justify-center p-5">
        <div className="w-full max-w-sm rounded-3xl bg-[var(--card)] border border-[var(--line)] p-6 shadow-xl space-y-4 text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-base font-extrabold text-[var(--tx)]">
              {this.state.isFirestorePermissionError
                ? '云端权限校验未通过'
                : '页面暂时遇到异常'}
            </h1>
            <p className="text-xs text-[var(--tx2)] leading-relaxed break-words">
              {this.state.message}
            </p>
            {this.state.operationSummary && (
              <p className="text-[10.5px] font-mono text-[var(--tx3)]">
                {this.state.operationSummary}
              </p>
            )}
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() =>
                this.setState({
                  hasError: false,
                  message: '',
                  isFirestorePermissionError: false,
                  operationSummary: undefined,
                })
              }
              className="min-h-[40px] px-4 py-2 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx)] cursor-pointer"
            >
              返回界面
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[40px] px-4 py-2 rounded-full bg-[var(--pri-d)] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>刷新应用</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
