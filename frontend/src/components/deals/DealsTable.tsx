import { Link } from 'react-router-dom'
import { MoreHorizontal, Trash2, CheckCircle, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { type Deal, formatCurrency } from './types'

interface DealsTableProps {
  deals: Deal[]
  onDelete: (id: string) => void
  onMarkWon: (id: string) => void
  onMarkLost: (id: string) => void
}

export function DealsTable({ deals, onDelete, onMarkWon, onMarkLost }: DealsTableProps) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Deal</TableHead>
            <TableHead>Value</TableHead>
            <TableHead className="hidden md:table-cell">Stage</TableHead>
            <TableHead className="hidden lg:table-cell">Company</TableHead>
            <TableHead className="hidden xl:table-cell">Close Date</TableHead>
            <TableHead className="w-12"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {deals.map((deal) => (
            <TableRow key={deal.id} className="hover:bg-muted/50">
              <TableCell>
                <Link to={`/deals/${deal.id}`}>
                  <p className="font-medium hover:text-primary">{deal.name}</p>
                  {deal.contact && (
                    <p className="text-sm text-muted-foreground">
                      {deal.contact.firstName} {deal.contact.lastName}
                    </p>
                  )}
                </Link>
              </TableCell>
              <TableCell>
                <span className="font-semibold text-primary">{formatCurrency(deal.value)}</span>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full" style={{ backgroundColor: deal.stage?.color || '#6b7280' }} />
                  {deal.stage?.name || '-'}
                </div>
              </TableCell>
              <TableCell className="hidden lg:table-cell">{deal.company?.name || '-'}</TableCell>
              <TableCell className="hidden xl:table-cell">
                {deal.expectedCloseDate ? new Date(deal.expectedCloseDate).toLocaleDateString('en-ZA') : '-'}
              </TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                      <Link to={`/deals/${deal.id}`}>View Details</Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    {!deal.isWon && !deal.isLost && (
                      <>
                        <DropdownMenuItem onClick={() => onMarkWon(deal.id)}>
                          <CheckCircle className="mr-2 h-4 w-4 text-green-500" />
                          Mark as Won
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onMarkLost(deal.id)}>
                          <XCircle className="mr-2 h-4 w-4 text-red-500" />
                          Mark as Lost
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                      </>
                    )}
                    <DropdownMenuItem className="text-destructive" onClick={() => onDelete(deal.id)}>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
          {deals.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                No deals found
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}
