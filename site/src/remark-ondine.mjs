/**
 * Turns each ```mermaid fence into an <ondine-player>: Ondine compiles the
 * diagram here, at build time, so the page ships the SVG and the player but
 * no Mermaid, parser or layout code. `%% narrate` lines in the fence become
 * the player's narration, so a diagram and its script live in the README.
 */
import { compile } from 'ondine-player/compiler';

export default function remarkOndine() {
  return (tree) => {
    visitCode(tree, (node, index, parent) => {
      parent.children[index] = {
        type: 'html',
        // The narration panel only when there is something to narrate; it is empty otherwise.
        value: `<ondine-player class="not-content" controls${node.value.includes('%% narrate') ? ' narration' : ''}>${compile(node.value).html}</ondine-player>`,
      };
    });
  };
}

function visitCode(node, fn) {
  for (const [index, child] of (node.children ?? []).entries()) {
    if (child.type === 'code' && child.lang === 'mermaid') {
      fn(child, index, node);
    } else {
      visitCode(child, fn);
    }
  }
}
