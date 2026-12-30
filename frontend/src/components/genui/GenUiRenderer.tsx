import { Component, type ErrorInfo, type ReactNode } from 'react';
import { GenUiNodeView } from './registry';
import { isGenUiNode, type GenUiAction, type GenUiNode } from './types';

interface BoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

/** A single bad node must never take down the conversation. */
class GenUiBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('[genui] node failed to render', error, info.componentStack);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function textFallback(node: GenUiNode): ReactNode {
  if (node.type === 'heading' || node.type === 'text' || node.type === 'callout') {
    return <p className="text-[11.5px] leading-6 text-slate-600 dark:text-slate-300">{node.text}</p>;
  }
  if (node.type === 'kv') {
    return (
      <ul className="text-[11px] leading-5 text-slate-600 dark:text-slate-300">
        {node.items.map((item) => (
          <li key={item.label}>
            {item.label}: {item.value}
          </li>
        ))}
      </ul>
    );
  }
  return null;
}

export function GenUiRenderer({
  blocks,
  onAction,
  isAr,
}: {
  blocks: GenUiNode[];
  onAction: (action: GenUiAction) => void;
  isAr: boolean;
}) {
  const nodes = blocks.filter(isGenUiNode);
  if (nodes.length === 0) return null;

  return (
    <div className="alwah-genui space-y-2.5" data-genui-count={nodes.length}>
      {nodes.map((node, index) => (
        <GenUiBoundary key={`${node.type}-${index}`} fallback={textFallback(node)}>
          <div className="alwah-genui-node" data-genui-type={node.type}>
            <GenUiNodeView node={node} onAction={onAction} isAr={isAr} />
          </div>
        </GenUiBoundary>
      ))}
    </div>
  );
}
