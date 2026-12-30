type Child = Node | string | null | undefined | false
type Props = Record<string, string | number | boolean | EventListener | undefined>

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value)
    else if (value === true) node.setAttribute(key, '')
    else if (value !== false && value !== undefined) node.setAttribute(key === 'cls' ? 'class' : key, String(value))
  }
  node.append(...children.flat().filter((c): c is Node | string => Boolean(c)))
  return node
}

export const safeLink = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`)

export const number = (value: number) => value.toLocaleString('en-US')
export const plural = (count: number, one: string, many = `${one}s`) => `${number(count)} ${count === 1 ? one : many}`

export const words = (text: string) =>
  text.split(' ').flatMap((word, i) => [el('span', { cls: 'word', style: `--i:${i}` }, el('span', {}, word)), ' '])
