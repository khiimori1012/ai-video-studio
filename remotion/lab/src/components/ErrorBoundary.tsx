import React from 'react';

interface ErrorBoundaryProps {
  label?: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class PlayerErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {hasError: false, errorMessage: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || '未知渲染错误',
    };
  }

  override componentDidCatch(error: Error): void {
    // Keep error local to the card boundary without crashing the whole page.
    console.warn('[MotionLab PlayerErrorBoundary]', this.props.label || '', error);
  }

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="player-error-fallback" role="alert">
          <div className="player-error-title">组件预览加载失败</div>
          <div className="player-error-detail">{this.state.errorMessage}</div>
        </div>
      );
    }
    return this.props.children;
  }
}
