# Automotive Provisioning

## Pipeline Custom Fields

The automotive pipeline supports custom fields for deal tracking. These are stored
in `Deal.pipelineFields` (JSON) and defined per-pipeline in `Pipeline.fields` (JSON).

### Suggested Automotive Custom Fields

When configuring the automotive pipeline, consider adding these custom fields:

| Field | Type | Description |
|-------|------|-------------|
| `tradeInOffered` | currency | Initial trade-in offer |
| `financeApproved` | boolean | Whether financing is approved |
| `financeAmount` | currency | Approved finance amount |
| `financeRate` | number | Interest rate |
| `deliveryDate` | date | Expected delivery date |
| `accessoriesTotal` | currency | Total accessories/add-ons |

### Extension Point

To add custom fields to the automotive pipeline during provisioning:

```typescript
// In enableAutomotive options:
{
  pipelineFields: [
    { name: 'tradeInOffered', type: 'currency', label: 'Trade-In Offer' },
    { name: 'financeApproved', type: 'boolean', label: 'Finance Approved' },
    // ...
  ]
}
```

This is currently not implemented but documented for future Phase 6 (F&I Products).

## Stage Customization

The default stages can be customized after creation via the Pipeline Management UI.
Automotive-specific stage suggestions:

1. **Lead** - Initial interest captured
2. **Test Drive** - Scheduled or completed test drive
3. **Negotiation** - Price and terms discussion
4. **Trade-In Appraisal** - Evaluating trade-in vehicle
5. **Financing** - Awaiting finance approval
6. **Finalization** - Paperwork and payment
7. **Won - Delivery** - Sale complete, vehicle delivered
8. **Lost** - Deal fell through

## Default Pipeline Behavior

When enabling automotive features with `createPipeline: true`:

- Creates "Vehicle Sales" pipeline with 8 default stages
- Sets the new pipeline as `isDefault: true`
- Unsets any existing default pipelines for the tenant
- Ensures tenant has exactly one default pipeline

## Stage Properties

Each stage includes:

- **name**: Stage display name
- **order**: Position in pipeline (1-8)
- **probability**: Win probability percentage (0-100)
- **color**: Hex color for UI display
- **isWon**: Boolean flag marking won stages (triggers vehicle SOLD status)
- **isLost**: Boolean flag marking lost stages (releases vehicle back to inventory)

## Integration with Vehicle Sales

The pipeline integrates with the Vehicle Inventory system:

- Moving a deal to a Won stage (`isWon: true`) sets the linked vehicle to SOLD status
- Moving a deal to a Lost stage (`isLost: true`) releases the vehicle back to available inventory
- See `04-02-deal-vehicle-linking-PLAN.md` for complete integration details
