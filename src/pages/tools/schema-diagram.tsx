import { useDeferredValue, useMemo, useState } from 'react'
import * as I from '@/icons'
import { GraphView } from '@/components/graph'
import { TextPane, ToolPage } from '@/components/kit'
import { Button, IconButton } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import type { Card } from '@/lib/graph/model'
import { schemaScene } from '@/lib/graph/schema'
import { attempt, plural } from '@/lib/problem'
import { useSaved } from '@/lib/store'

const ID = 'schema-diagram'
const SQL = `CREATE TABLE customers (
  id          uuid PRIMARY KEY,
  email       varchar(255) NOT NULL UNIQUE,
  name        text NOT NULL,
  created_at  timestamp with time zone NOT NULL
);
CREATE TABLE addresses (
  id           uuid PRIMARY KEY,
  customer_id  uuid NOT NULL REFERENCES customers(id),
  street       text NOT NULL,
  city         text NOT NULL,
  country      char(2) NOT NULL
);
CREATE TABLE products (
  sku     varchar(32) PRIMARY KEY,
  title   text NOT NULL,
  price   numeric(10, 2) NOT NULL,
  stock   integer NOT NULL
);
CREATE TABLE orders (
  id           bigint PRIMARY KEY,
  customer_id  uuid NOT NULL REFERENCES customers(id),
  ship_to      uuid REFERENCES addresses(id),
  status       varchar(20) NOT NULL,
  placed_at    timestamp NOT NULL
);
CREATE TABLE order_lines (
  order_id  bigint NOT NULL,
  sku       varchar(32) NOT NULL,
  quantity  integer NOT NULL,
  price     numeric(10, 2) NOT NULL,
  PRIMARY KEY (order_id, sku),
  FOREIGN KEY (order_id) REFERENCES orders(id),
  FOREIGN KEY (sku) REFERENCES products(sku)
);
CREATE TABLE payments (
  id        uuid PRIMARY KEY,
  order_id  bigint NOT NULL REFERENCES orders(id),
  amount    numeric(10, 2) NOT NULL,
  paid_at   timestamp
);
`

export default function SchemaDiagram() {
  const [text, setText] = useDraft(ID, SQL)
  const [down, setDown] = useSaved('schema-down', false)
  const [side, setSide] = useSaved('graph-text', true)
  const [turn, setTurn] = useState(0), [picked, setPicked] = useState<{ card: Card | null; row: number }>({ card: null, row: -1 })
  const later = useDeferredValue(text)
  // `turn` changes to lay it out afresh, after cards were moved
  const result = useMemo(() => (later.trim() ? attempt(() => ({ ...schemaScene(later, down), turn })) : null), [later, down, turn])
  const done = result?.ok ? result.value : null
  const now = useMemo(() => (done ? { scene: done.scene, start: true, selected: picked.card && done.scene.cards.includes(picked.card) ? picked.card : null, row: picked.row } : null), [done, picked])
  return (
    <ToolPage id={ID}>
      <div className="graph-bar"><p className="muted">{done ? `Drawn from ${done.from}: ${plural(done.scene.cards.length, 'card')}, ${plural(done.scene.edges.length, 'link')}. Drag cards to arrange them.` : 'SQL tables, a JSON Schema, OpenAPI or any JSON.'}</p><Button size="sm" variant="ghost" className="flush" icon={I.FileText} aria-pressed={side} onClick={() => setSide(!side)}>{side ? 'Hide text' : 'Show text'}</Button></div>
      <div className={`graph-page${side ? '' : ' is-wide'}`}>
        {side && <TextPane label="Your schema" value={text} onChange={setText} example={SQL} placeholder="CREATE TABLE statements, a JSON Schema, OpenAPI in JSON, or a JSON to see its shape" problem={result && !result.ok ? result.problem : null} />}
        {now ? <GraphView movable now={now} name="Schema diagram" file="schema" onPick={(card, row) => setPicked({ card, row })} tools={<><Button size="sm" onClick={() => setTurn(turn + 1)}>Tidy up</Button><IconButton label={down ? 'Draw from left to right' : 'Draw from top to bottom'} icon={I.Flow} className={down ? '' : 'is-turned'} onClick={() => setDown(!down)} /></>} />
          : <div className="graph graph-none"><p className="pane-empty">{result ? 'Fix the mistake in the text, and the diagram appears here.' : 'The diagram appears here.'}</p></div>}
      </div>
    </ToolPage>
  )
}
