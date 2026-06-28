import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'sonner'
import { Layout } from '@/components/layout'
import { ProtectedRoute } from '@/components/auth'
import {
  QuoteRedirect,
  QuoteEditRedirect,
  InvoiceRedirect,
  InvoiceEditRedirect,
  TemplateRedirect,
} from '@/pages/billing/redirects'
import { useTheme } from '@/hooks/useTheme'
import { AccentColorProvider, WebSocketProvider } from '@/providers'
import { BranchProvider } from '@/contexts/BranchContext'
import { PageLoader } from '@/components/ui/page-loader'
import { PageErrorBoundary } from '@/components/ui/error-boundary'

// Auth Pages - eagerly loaded (entry points)
import Login from '@/pages/auth/Login'
import Register from '@/pages/auth/Register'
import ForgotPassword from '@/pages/auth/ForgotPassword'
import ResetPassword from '@/pages/auth/ResetPassword'

// Dashboard - eagerly loaded (most common landing page)
import SecurityDashboard from '@/pages/security-dashboard/SecurityDashboard'
// R.13 analytics & visibility
const ExecutiveDashboard = lazy(() => import('@/pages/ExecutiveDashboard'))
const AnalyticsWorkspace = lazy(() => import('@/pages/AnalyticsWorkspace'))

// Protected Pages - lazy loaded for code splitting
const Contacts = lazy(() => import('@/pages/Contacts'))
const ContactDetail = lazy(() => import('@/pages/ContactDetail'))
const ContactGroupDetail = lazy(() => import('@/pages/ContactGroupDetail'))
const Deals = lazy(() => import('@/pages/Deals'))
const DealDetail = lazy(() => import('@/pages/DealDetail'))
const Pipelines = lazy(() => import('@/pages/Pipelines'))
const Activities = lazy(() => import('@/pages/Activities'))
const Reports = lazy(() => import('@/pages/Reports'))
const SettingsLanding = lazy(() => import('@/pages/SettingsLanding'))
const Agents = lazy(() => import('@/pages/Agents'))
const Inbox = lazy(() => import('@/pages/Inbox'))
const Automations = lazy(() => import('@/pages/Automations'))
// Billing - consolidated quotes/invoices/templates
const Billing = lazy(() => import('@/pages/billing/Billing'))
const QuoteBuilder = lazy(() => import('@/pages/quotes/QuoteBuilder'))
const QuoteDetail = lazy(() => import('@/pages/quotes/QuoteDetail'))
const QuoteTemplateBuilder = lazy(() => import('@/pages/quotes/QuoteTemplateBuilder'))
const InvoiceDetail = lazy(() => import('@/pages/invoices/InvoiceDetail'))
const InvoiceBuilder = lazy(() => import('@/pages/invoices/InvoiceBuilder'))
const Sequences = lazy(() => import('@/pages/Sequences'))
const SequenceDetail = lazy(() => import('@/pages/SequenceDetail'))
const Copilot = lazy(() => import('@/pages/Copilot'))
// Hardware Distribution — Stage 2/3 lifecycle workspaces
const Today = lazy(() => import('@/pages/lifecycle/Today'))
const CommandCentre = lazy(() => import('@/pages/lifecycle/CommandCentre'))
const Orders = lazy(() => import('@/pages/lifecycle/Orders'))
const OrderDetail = lazy(() => import('@/pages/lifecycle/OrderDetail'))
const Procurement = lazy(() => import('@/pages/lifecycle/Procurement'))
const InventoryDashboard = lazy(() => import('@/pages/lifecycle/InventoryDashboard'))
const AccountsList = lazy(() => import('@/pages/lifecycle/AccountsList'))
const AccountDetail = lazy(() => import('@/pages/lifecycle/AccountDetail'))
const Invoicing = lazy(() => import('@/pages/lifecycle/Invoicing'))
const SupplierDetail = lazy(() => import('@/pages/lifecycle/SupplierDetail'))
const PurchaseOrderDetail = lazy(() => import('@/pages/lifecycle/PurchaseOrderDetail'))
const ReorderWorkspace = lazy(() => import('@/pages/lifecycle/ReorderWorkspace'))
const ReceivingWorkspace = lazy(() => import('@/pages/lifecycle/ReceivingWorkspace'))
const PickingWorkspace = lazy(() => import('@/pages/lifecycle/PickingWorkspace'))
const QuotationsFollowup = lazy(() => import('@/pages/lifecycle/QuotationsFollowup'))
const AgedDebtor = lazy(() => import('@/pages/lifecycle/AgedDebtor'))
const Service = lazy(() => import('@/pages/lifecycle/Service'))
const Knowledge = lazy(() => import('@/pages/Knowledge'))
const KnowledgeDetail = lazy(() => import('@/pages/KnowledgeDetail'))
const KnowledgeSettings = lazy(() => import('@/pages/KnowledgeSettings'))
const Team = lazy(() => import('@/pages/Team'))

// Settings Pages - lazy loaded (Phase 19)
const ProfilePage = lazy(() => import('@/pages/settings/ProfilePage'))
const NotificationsPage = lazy(() => import('@/pages/settings/NotificationsPage'))
const AppearancePage = lazy(() => import('@/pages/settings/AppearancePage'))
const OrganizationPage = lazy(() => import('@/pages/settings/OrganizationPage'))
const TeamSecurityPage = lazy(() => import('@/pages/settings/TeamSecurityPage'))
const BillingPage = lazy(() => import('@/pages/settings/BillingPage'))
const IntegrationsMarketplace = lazy(() => import('@/pages/settings/IntegrationsMarketplace'))
const ApiWebhooksPage = lazy(() => import('@/pages/settings/ApiWebhooksPage'))
const CustomFieldsPage = lazy(() => import('@/pages/settings/CustomFieldsPage'))
const DataManagementPage = lazy(() => import('@/pages/settings/DataManagementPage'))
const DemoToolsPage = lazy(() => import('@/pages/settings/DemoToolsPage'))
const AlertsSettings = lazy(() => import('@/pages/settings/AlertsSettings'))
const AutomotivePage = lazy(() => import('@/pages/settings/AutomotivePage'))

// Email Marketing Pages
const EmailTemplates = lazy(() => import('@/pages/settings/EmailTemplates'))
const EmailTemplateBuilder = lazy(() => import('@/pages/settings/EmailTemplateBuilder'))
const Campaigns = lazy(() => import('@/pages/settings/Campaigns'))
const CampaignBuilder = lazy(() => import('@/pages/settings/CampaignBuilder'))
const CampaignDetail = lazy(() => import('@/pages/settings/CampaignDetail'))

// Integration detail pages
const GmailDetailPage = lazy(() => import('@/pages/settings/integrations/GmailDetailPage'))
const OutlookDetailPage = lazy(() => import('@/pages/settings/integrations/OutlookDetailPage'))
const ImapDetailPage = lazy(() => import('@/pages/settings/integrations/ImapDetailPage'))
const GoogleCalendarDetailPage = lazy(() => import('@/pages/settings/integrations/GoogleCalendarDetailPage'))
const ZoomDetailPage = lazy(() => import('@/pages/settings/integrations/ZoomDetailPage'))
const SmsDetailPage = lazy(() => import('@/pages/settings/integrations/SmsDetailPage'))
const WhatsappDetailPage = lazy(() => import('@/pages/settings/integrations/WhatsappDetailPage'))
const TelegramDetailPage = lazy(() => import('@/pages/settings/integrations/TelegramDetailPage'))
const WebchatDetailPage = lazy(() => import('@/pages/settings/integrations/WebchatDetailPage'))
const FacebookDetailPage = lazy(() => import('@/pages/settings/integrations/FacebookDetailPage'))
const InstagramDetailPage = lazy(() => import('@/pages/settings/integrations/InstagramDetailPage'))
const PayfastDetailPage = lazy(() => import('@/pages/settings/integrations/PayfastDetailPage'))

// Public Pages - lazy loaded
const TenantBookingPage = lazy(() => import('@/pages/public/TenantBookingPage'))
const PublicBookingPage = lazy(() => import('@/pages/public/PublicBookingPage'))
const CancelBookingPage = lazy(() => import('@/pages/public/CancelBookingPage'))
const RescheduleBookingPage = lazy(() => import('@/pages/public/RescheduleBookingPage'))
const PublicQuotePage = lazy(() => import('@/pages/public/PublicQuotePage'))
const PublicInvoicePage = lazy(() => import('@/pages/public/PublicInvoicePage'))
const PaymentSuccessPage = lazy(() => import('@/pages/public/PaymentSuccessPage'))
const PaymentCancelPage = lazy(() => import('@/pages/public/PaymentCancelPage'))
const Unsubscribe = lazy(() => import('@/pages/Unsubscribe'))
const PublicTestDrivePage = lazy(() => import('@/pages/public/PublicTestDrivePage'))
const PublicRepTestDrivePage = lazy(() => import('@/pages/public/PublicRepTestDrivePage'))
const PublicFIClaimPage = lazy(() => import('@/pages/public/PublicFIClaimPage'))

// Automotive Pages - lazy loaded
const Branches = lazy(() => import('@/pages/Branches'))
const BranchDetail = lazy(() => import('@/pages/BranchDetail'))
const Vehicles = lazy(() => import('@/pages/vehicles/Vehicles'))
const VehicleDetail = lazy(() => import('@/pages/vehicles/VehicleDetail'))
const VehicleEdit = lazy(() => import('@/pages/vehicles/VehicleEdit'))
const Parts = lazy(() => import('@/pages/Parts'))
const PartDetail = lazy(() => import('@/pages/PartDetail'))
const CounterSales = lazy(() => import('@/pages/CounterSales'))
const TradeIns = lazy(() => import('@/pages/trade-ins/TradeIns'))
const TradeInCreate = lazy(() => import('@/pages/trade-ins/TradeInCreate'))
const TradeInDetail = lazy(() => import('@/pages/trade-ins/TradeInDetail'))
// NSA Security
const ContractorsList = lazy(() => import('@/pages/security-contractors/ContractorsList'))
const ContractorCreate = lazy(() => import('@/pages/security-contractors/ContractorCreate'))
const ContractorDetail = lazy(() => import('@/pages/security-contractors/ContractorDetail'))
// NSA Firearm registry (R.12)
const FirearmsList = lazy(() => import('@/pages/firearms/FirearmsList'))
const FirearmDetail = lazy(() => import('@/pages/firearms/FirearmDetail'))
// NSA Recruitment (Phases R.4, R.5)
const CandidatesList = lazy(() => import('@/pages/recruitment/CandidatesList'))
const CandidateDetail = lazy(() => import('@/pages/recruitment/CandidateDetail'))
const AssessmentGroups = lazy(() => import('@/pages/recruitment/AssessmentGroups'))
const AssessmentGroupDetail = lazy(() => import('@/pages/recruitment/AssessmentGroupDetail'))
const ShootingRanges = lazy(() => import('@/pages/recruitment/ShootingRanges'))
const ShootingRangeDetail = lazy(() => import('@/pages/recruitment/ShootingRangeDetail'))
const QuoteRequestsList = lazy(() => import('@/pages/security-quoting/QuoteRequestsList'))
const QuoteRequestDetail = lazy(() => import('@/pages/security-quoting/QuoteRequestDetail'))
const TestParserPage = lazy(() => import('@/pages/security-quoting/TestParserPage'))
const CalendarPage = lazy(() => import('@/pages/security-calendar/CalendarPage'))
const TestDrives = lazy(() => import('@/pages/TestDrives'))
const TestDriveAnalytics = lazy(() => import('@/pages/TestDriveAnalytics'))
const AutomotiveReports = lazy(() => import('@/pages/AutomotiveReports'))
const FIProducts = lazy(() => import('@/pages/fi/FIProducts'))
const FIProductDetail = lazy(() => import('@/pages/fi/FIProductDetail'))
const FIProductBuilder = lazy(() => import('@/pages/fi/FIProductBuilder'))
const FIProviders = lazy(() => import('@/pages/fi/FIProviders'))
const FinanceApplications = lazy(() => import('@/pages/fi/FinanceApplications'))
const FIClaimsV2 = lazy(() => import('@/pages/fi/FIClaimsV2'))
const FIClaimDetailV2 = lazy(() => import('@/pages/fi/FIClaimDetailV2'))
const FIReports = lazy(() => import('@/pages/fi/FIReports'))

// Marketing Command Center
const MarketingCommandCenter = lazy(() => import('@/pages/MarketingCommandCenter'))

// Marketing Hub Pages
const MarketingInsights = lazy(() => import('@/pages/marketing-hub/Insights'))
const MarketingPromotions = lazy(() => import('@/pages/marketing-hub/Promotions'))
const MarketingInquiryQueue = lazy(() => import('@/pages/marketing-hub/InquiryQueue'))
const MarketingPerformance = lazy(() => import('@/pages/marketing-hub/Performance'))
const MarketingWorkflows = lazy(() => import('@/pages/marketing-hub/Workflows'))
const MarketingWorkflowBuilder = lazy(() => import('@/pages/marketing-hub/WorkflowBuilder'))
const MarketingWorkflowDetail = lazy(() => import('@/pages/marketing-hub/WorkflowDetail'))
const MarketingSocial = lazy(() => import('@/pages/marketing-hub/Social'))

function App() {
  // Initialize theme on mount
  useTheme()

  return (
    <AccentColorProvider>
      <WebSocketProvider>
        <BranchProvider>
          {/*
            Outer Suspense: Catches public page lazy loads (booking, quotes, unsubscribe).
            For protected pages inside Layout, a nested Suspense wraps the Outlet,
            so the Sidebar and Header remain visible during page transitions.
          */}
          <PageErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Public routes - no auth required */}
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />

                {/* Public booking pages - guests can book meetings */}
                <Route path="/book/:tenantSlug" element={<TenantBookingPage />} />
                <Route path="/book/:tenantSlug/:meetingSlug" element={<PublicBookingPage />} />

                {/* Guest self-service booking management */}
                <Route path="/booking/cancel/:token" element={<CancelBookingPage />} />
                <Route path="/booking/reschedule/:token" element={<RescheduleBookingPage />} />

                {/* Public test drive booking - automotive */}
                <Route path="/test-drive/:tenantSlug/:branchSlug/:vehicleSlug" element={<PublicTestDrivePage />} />
                {/* Rep-specific test drive booking - auto-assigned to sending rep */}
                <Route path="/test-drive/:tenantSlug/rep/:repId/:vehicleId" element={<PublicRepTestDrivePage />} />

                {/* Public F&I Claim submission */}
                <Route path="/claim/:tenantSlug/:claimToken" element={<PublicFIClaimPage />} />

                {/* Public quote view - shared quotes */}
                <Route path="/q/:token" element={<PublicQuotePage />} />

                {/* Public invoice view - shared invoices */}
                <Route path="/i/:token" element={<PublicInvoicePage />} />

                {/* Payment return pages */}
                <Route path="/payment/success" element={<PaymentSuccessPage />} />
                <Route path="/payment/cancel" element={<PaymentCancelPage />} />

                {/* Unsubscribe page - public for email compliance */}
                <Route path="/unsubscribe" element={<Unsubscribe />} />

                {/* Protected routes */}
                <Route element={<ProtectedRoute />}>
                  <Route path="/" element={<Layout />}>
                    {/* NSA demo: post-login lands on /security/dashboard
                        instead of the inherited automotive DashboardV2.
                        Keep the route reachable for now (no consumer in
                        the demo sidebar — Dashboard nav points to
                        /security/dashboard explicitly) since hidden
                        modules still wire up at this path. */}
                    {/* Security Command Center is the post-login landing (NSA fork). */}
                    <Route index element={<Navigate to="/today" replace />} />
                    {/* Hardware Distribution — Stage 2/3 lifecycle workspaces */}
                    <Route path="today" element={<Today />} />
                    <Route path="command-centre" element={<CommandCentre />} />
                    <Route path="orders" element={<Orders />} />
                    <Route path="orders/picking" element={<PickingWorkspace />} />
                    <Route path="orders/quotations" element={<QuotationsFollowup />} />
                    <Route path="orders/aged-debtor" element={<AgedDebtor />} />
                    <Route path="orders/:id" element={<OrderDetail />} />
                    <Route path="procurement" element={<Procurement />} />
                    <Route path="procurement/receiving" element={<ReceivingWorkspace />} />
                    <Route path="procurement/po/:id" element={<PurchaseOrderDetail />} />
                    <Route path="suppliers/:id" element={<SupplierDetail />} />
                    <Route path="inventory" element={<InventoryDashboard />} />
                    <Route path="inventory/reorder" element={<ReorderWorkspace />} />
                    <Route path="service" element={<Service />} />
                    <Route path="service/:id" element={<Service />} />
                    <Route path="accounts" element={<AccountsList />} />
                    <Route path="accounts/:id" element={<AccountDetail />} />
                    <Route path="invoicing" element={<Invoicing />} />
                    <Route path="dashboard" element={<SecurityDashboard />} />
                    <Route path="dashboard/executive" element={<ExecutiveDashboard />} />
                    <Route path="analytics" element={<AnalyticsWorkspace />} />
                    <Route path="security/dashboard" element={<SecurityDashboard />} />
                    <Route path="contacts" element={<Contacts />} />
                    <Route path="contacts/groups/:id" element={<ContactGroupDetail />} />
                    <Route path="contacts/:id" element={<ContactDetail />} />
                    <Route path="deals" element={<Deals />} />
                    <Route path="deals/:id" element={<DealDetail />} />
                    {/* Phase 8.3 — security-vertical alias for deal detail. The form
                        routes to this path after creating a job. Same component, same
                        permissions; just a friendlier URL for operators. */}
                    <Route path="security/jobs/:id" element={<DealDetail />} />
                    <Route path="pipelines" element={<Pipelines />} />
                    {/* Billing - consolidated quotes/invoices/templates */}
                    <Route path="billing" element={<Billing />} />
                    <Route path="billing/quotes/new" element={<QuoteBuilder />} />
                    <Route path="billing/quotes/:id" element={<QuoteDetail />} />
                    <Route path="billing/quotes/:id/edit" element={<QuoteBuilder />} />
                    <Route path="billing/invoices/new" element={<InvoiceBuilder />} />
                    <Route path="billing/invoices/:id" element={<InvoiceDetail />} />
                    <Route path="billing/invoices/:id/edit" element={<InvoiceBuilder />} />
                    <Route path="billing/templates/new" element={<QuoteTemplateBuilder />} />
                    <Route path="billing/templates/:id" element={<QuoteTemplateBuilder />} />
                    {/* Legacy redirects for quotes/invoices */}
                    <Route path="quotes" element={<Navigate to="/billing?tab=quotes" replace />} />
                    <Route path="quotes/templates" element={<Navigate to="/billing?tab=templates" replace />} />
                    <Route path="quotes/templates/new" element={<Navigate to="/billing/templates/new" replace />} />
                    <Route path="quotes/templates/:id" element={<TemplateRedirect />} />
                    <Route path="quotes/new" element={<Navigate to="/billing/quotes/new" replace />} />
                    <Route path="quotes/:id" element={<QuoteRedirect />} />
                    <Route path="quotes/:id/edit" element={<QuoteEditRedirect />} />
                    <Route path="invoices" element={<Navigate to="/billing?tab=invoices" replace />} />
                    <Route path="invoices/new" element={<Navigate to="/billing/invoices/new" replace />} />
                    <Route path="invoices/:id" element={<InvoiceRedirect />} />
                    <Route path="invoices/:id/edit" element={<InvoiceEditRedirect />} />
                    <Route path="activities" element={<Activities />} />
                    <Route path="inbox" element={<Inbox />} />
                    <Route path="team" element={<Team />} />
                    <Route path="team/channel/:channelId" element={<Team />} />
                    <Route path="team/dm/:conversationId" element={<Team />} />
                    <Route path="team/group/:groupId" element={<Team />} />
                    <Route path="agents" element={<Agents />} />
                    <Route path="agents/:agentId" element={<Agents />} />
                    <Route path="automations" element={<Automations />} />
                    <Route path="sequences" element={<Sequences />} />
                    <Route path="sequences/new" element={<SequenceDetail />} />
                    <Route path="sequences/:id" element={<SequenceDetail />} />
                    <Route path="reports" element={<Reports />} />
                    <Route path="copilot" element={<Copilot />} />
                    <Route path="knowledge" element={<Knowledge />} />
                    <Route path="knowledge/:documentId" element={<KnowledgeDetail />} />
                    <Route path="knowledge/settings" element={<KnowledgeSettings />} />
                    {/* Automotive routes */}
                    <Route path="branches" element={<Branches />} />
                    <Route path="branches/:id" element={<BranchDetail />} />
                    <Route path="vehicles" element={<Vehicles />} />
                    <Route path="vehicles/:id" element={<VehicleDetail />} />
                    <Route path="vehicles/:id/edit" element={<VehicleEdit />} />
                    <Route path="parts" element={<Parts />} />
                    <Route path="parts/:id" element={<PartDetail />} />
                    <Route path="counter-sales" element={<CounterSales />} />
                    <Route path="trade-ins" element={<TradeIns />} />
                    <Route path="trade-ins/new" element={<TradeInCreate />} />
                    <Route path="trade-ins/:id" element={<TradeInDetail />} />
                    {/* NSA Security — Calendar still a placeholder (Phase 5) */}
                    <Route path="security/quote-requests" element={<QuoteRequestsList />} />
                    <Route path="security/quote-requests/test-parser" element={<TestParserPage />} />
                    <Route path="security/quote-requests/:id" element={<QuoteRequestDetail />} />
                    <Route path="security/calendar" element={<CalendarPage />} />
                    <Route path="security/contractors" element={<ContractorsList />} />
                    <Route path="security/contractors/new" element={<ContractorCreate />} />
                    <Route path="security/contractors/:id" element={<ContractorDetail />} />
                    <Route path="firearms" element={<FirearmsList />} />
                    <Route path="firearms/:id" element={<FirearmDetail />} />
                    {/* Recruitment (Phases R.4, R.5) — full funnel from inbox parse to assessment outcomes */}
                    <Route path="recruitment/candidates" element={<CandidatesList />} />
                    <Route path="recruitment/candidates/:id" element={<CandidateDetail />} />
                    <Route path="recruitment/groups" element={<AssessmentGroups />} />
                    <Route path="recruitment/groups/:id" element={<AssessmentGroupDetail />} />
                    <Route path="recruitment/ranges" element={<ShootingRanges />} />
                    <Route path="recruitment/ranges/:id" element={<ShootingRangeDetail />} />
                    <Route path="test-drives" element={<TestDrives />} />
                    <Route path="test-drives/analytics" element={<TestDriveAnalytics />} />
                    <Route path="automotive-reports" element={<AutomotiveReports />} />
                    {/* F&I (Finance & Insurance) - Overview removed, redirects to Reports */}
                    <Route path="fi" element={<Navigate to="/fi/reports" replace />} />
                    {/* F&I Products - now under Inventory */}
                    <Route path="inventory/fi-products" element={<FIProducts />} />
                    <Route path="inventory/fi-products/new" element={<FIProductBuilder />} />
                    <Route path="inventory/fi-products/:id" element={<FIProductDetail />} />
                    <Route path="inventory/fi-products/:id/edit" element={<FIProductBuilder />} />
                    <Route path="fi/providers" element={<FIProviders />} />
                    {/* Finance Applications */}
                    <Route path="fi/finance-applications" element={<FinanceApplications />} />
                    {/* Insurance Claims */}
                    <Route path="fi/claims-v2" element={<FIClaimsV2 />} />
                    <Route path="fi/claims-v2/:id" element={<FIClaimDetailV2 />} />
                    <Route path="fi/reports" element={<FIReports />} />
                    {/* Marketing Command Center */}
                    <Route
                      path="marketing"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <MarketingCommandCenter />
                        </Suspense>
                      }
                    />
                    {/* Marketing Hub Pages */}
                    <Route
                      path="marketing/insights"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <MarketingInsights />
                        </Suspense>
                      }
                    />
                    <Route
                      path="marketing/promotions"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <MarketingPromotions />
                        </Suspense>
                      }
                    />
                    <Route
                      path="marketing/inquiries"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <MarketingInquiryQueue />
                        </Suspense>
                      }
                    />
                    <Route
                      path="marketing/performance"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <MarketingPerformance />
                        </Suspense>
                      }
                    />
                    {/* Redirects for old analytics/reports URLs */}
                    <Route path="marketing/analytics" element={<Navigate to="/marketing/performance" replace />} />
                    <Route
                      path="marketing/reports"
                      element={<Navigate to="/marketing/performance?tab=reports" replace />}
                    />
                    {/* Marketing Workflows */}
                    <Route
                      path="marketing/workflows"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <MarketingWorkflows />
                        </Suspense>
                      }
                    />
                    <Route
                      path="marketing/workflows/new"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <MarketingWorkflowBuilder />
                        </Suspense>
                      }
                    />
                    <Route
                      path="marketing/workflows/:id"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <MarketingWorkflowDetail />
                        </Suspense>
                      }
                    />
                    <Route
                      path="marketing/workflows/:id/edit"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <MarketingWorkflowBuilder />
                        </Suspense>
                      }
                    />
                    {/* Marketing - Social Media */}
                    <Route
                      path="marketing/social"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <MarketingSocial />
                        </Suspense>
                      }
                    />
                    {/* Marketing - Campaigns */}
                    <Route
                      path="campaigns"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <Campaigns />
                        </Suspense>
                      }
                    />
                    <Route
                      path="campaigns/new"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <CampaignBuilder />
                        </Suspense>
                      }
                    />
                    <Route
                      path="campaigns/templates"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <EmailTemplates />
                        </Suspense>
                      }
                    />
                    <Route
                      path="campaigns/templates/new"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <EmailTemplateBuilder />
                        </Suspense>
                      }
                    />
                    <Route
                      path="campaigns/templates/:id"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <EmailTemplateBuilder />
                        </Suspense>
                      }
                    />
                    <Route
                      path="campaigns/:id"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <CampaignDetail />
                        </Suspense>
                      }
                    />
                    <Route
                      path="campaigns/:id/edit"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <CampaignBuilder />
                        </Suspense>
                      }
                    />
                    {/* Settings sub-pages (new architecture) */}
                    <Route
                      path="settings/profile"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <ProfilePage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/notifications"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <NotificationsPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/appearance"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <AppearancePage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/organization"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <OrganizationPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/team"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <TeamSecurityPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/billing"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <BillingPage />
                        </Suspense>
                      }
                    />
                    {/* Integration detail pages (must come before /settings/integrations) */}
                    <Route
                      path="settings/integrations/gmail"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <GmailDetailPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/integrations/outlook"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <OutlookDetailPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/integrations/imap"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <ImapDetailPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/integrations/google-calendar"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <GoogleCalendarDetailPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/integrations/zoom"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <ZoomDetailPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/integrations/sms"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <SmsDetailPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/integrations/whatsapp"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <WhatsappDetailPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/integrations/telegram"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <TelegramDetailPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/integrations/webchat"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <WebchatDetailPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/integrations/facebook"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <FacebookDetailPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/integrations/instagram"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <InstagramDetailPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/integrations/payfast"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <PayfastDetailPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/integrations"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <IntegrationsMarketplace />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/api"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <ApiWebhooksPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/custom-fields"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <CustomFieldsPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/data"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <DataManagementPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/demo-tools"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <DemoToolsPage />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/alerts"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <AlertsSettings />
                        </Suspense>
                      }
                    />
                    <Route
                      path="settings/automotive"
                      element={
                        <Suspense fallback={<PageLoader />}>
                          <AutomotivePage />
                        </Suspense>
                      }
                    />
                    {/* Main settings landing (new card grid from 19-02) */}
                    <Route path="settings" element={<SettingsLanding />} />
                  </Route>
                </Route>
              </Routes>
            </Suspense>
          </PageErrorBoundary>
          <Toaster position="bottom-right" richColors />
        </BranchProvider>
      </WebSocketProvider>
    </AccentColorProvider>
  )
}

export default App
