import { useSelector } from "react-redux";
import { lazy, Suspense, useEffect, useRef } from "react";
import { Routes, Route, Outlet, Link, Navigate, useLocation } from "react-router-dom";

import NavBarIndex from "@/components/layout/Navbar/NavBarIndex";
import Footer from "@/components/layout/Footer";
import ProtectedRoute from "@/components/shared/ProtectedRoute";
import { ADMIN_ROLES, CRM_WORKSPACE_ROLES, LEARNER_ROLES, ROUTES, TEAM_MANAGER_ROLES } from "@/config/app";

// ── Pages (code-split per route) ─────────────────────────
// Public
const Home = lazy(() => import("@/pages/public/HomePage/Home"));
const About = lazy(() => import("@/pages/public/AboutCompany/About"));
const CoursesPage = lazy(() => import("@/pages/public/Courses/CoursesPage"));
const CourseDetailPage = lazy(() => import("@/pages/public/CourseDetail/CourseDetailIndex"));
const VerifyCertificatePage = lazy(() => import("@/pages/public/VerifyCertificate/VerifyCertificatePage"));
const OfferPage = lazy(() => import("@/pages/public/Offer/OfferPage"));
const PmiAtpPage = lazy(() => import("@/pages/public/PmiAtp/PmiAtpPage"));
const ContactPagePublic = lazy(() => import("@/pages/contact/ContactPagePublic"));
const PrivacyPolicyPage = lazy(() => import("@/pages/legal/PrivacyPolicyPage"));
const TermsOfServicePage = lazy(() => import("@/pages/legal/TermsOfServicePage"));
const ComplaintsPolicyPage = lazy(() => import("@/pages/legal/ComplaintsPolicyPage"));

// Auth
const LoginPage = lazy(() => import("@/pages/auth/LoginPage"));
const RegisterPage = lazy(() => import("@/pages/auth/RegisterPage"));
const ForgotPasswordPage = lazy(() =>
    import("@/pages/auth/PasswordResetPages").then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
    import("@/pages/auth/PasswordResetPages").then((m) => ({ default: m.ResetPasswordPage }))
);
const OAuthCallback = lazy(() => import("@/pages/auth/OAuthCallback"));
const ChangePasswordPage = lazy(() => import("@/pages/auth/ChangePasswordPage"));

// Student
const StudentLayout = lazy(() => import("@/components/layout/StudentLayout"));
const DashboardPage = lazy(() => import("@/pages/student/DashboardPage"));
const MyCoursesPage = lazy(() => import("@/pages/student/MyCoursesPage"));
const CertificatesPage = lazy(() => import("@/pages/student/CertificatesPage"));
const PaymentHistoryPage = lazy(() => import("@/pages/student/PaymentHistoryPage"));
const ProfilePage = lazy(() => import("@/pages/student/ProfilePage"));
const CoursePlayerPage = lazy(() => import("@/pages/student/CoursePlayerPage"));
const ExamInterface = lazy(() => import("@/pages/student/ExamInterface"));
const CheckoutPage = lazy(() => import("@/pages/student/CheckoutPage/PaymentIndex"));
const PaypalReturnPage = lazy(() => import("@/pages/student/CheckoutPage/PaypalReturnPage"));
const CheckoutDonePage = lazy(() => import("@/pages/student/CheckoutPage/CheckoutDonePage"));

// Admin
const AdminLayout = lazy(() => import("@/components/layout/AdminLayout"));
const AdminDashboard = lazy(() => import("@/pages/admin/AdminDashboard"));
const UsersPage = lazy(() => import("@/pages/admin/UsersPage"));
const AssignCoursesPage = lazy(() => import("@/pages/admin/AssignCoursesPage"));
const LiveBatchesPage = lazy(() => import("@/pages/admin/LiveBatchesPage"));
const AdminCoursesPage = lazy(() => import("@/pages/admin/CoursesPage"));
const BulkImportPage = lazy(() => import("@/pages/admin/BulkImportPage"));
const CurriculumPage = lazy(() => import("@/pages/admin/CurriculumPage"));
const CategoriesPage = lazy(() => import("@/pages/admin/CategoriesPage"));
const ReviewsManagementPage = lazy(() => import("@/pages/admin/ReviewsManagementPage"));
const PaymentsPage = lazy(() => import("@/pages/admin/PaymentsPage"));
const EnrollmentsPage = lazy(() => import("@/pages/admin/EnrollmentsPage"));
const DiscountsPage = lazy(() => import("@/pages/admin/DiscountsPage"));
const AdminCertificatesPage = lazy(() => import("@/pages/admin/CertificatesPage"));
const TeamPage = lazy(() => import("@/pages/admin/TeamPage"));
const DistributionPage = lazy(() => import("@/pages/admin/DistributionPage"));
const CrmReportsPage = lazy(() => import("@/pages/admin/CrmReportsPage"));
const CallRecordingsPage = lazy(() => import("@/pages/admin/CallRecordingsPage"));
const TeamChat = lazy(() => import("@/components/chat/TeamChat"));
const BackupsPage = lazy(() => import("@/pages/admin/BackupsPage"));
const IntegrationsPage = lazy(() => import("@/pages/admin/IntegrationsPage"));
const ConsultantLayout = lazy(() => import("@/pages/consultant/ConsultantLayout"));
const crmPage = (name) => lazy(() => import("@/pages/consultant/ConsultantPages").then((m) => ({ default: m[name] })));
const ConsultantOverviewPage = crmPage("ConsultantOverviewPage");
const ConsultantLeadsPage = crmPage("ConsultantLeadsPage");
const ConsultantFollowUpsPage = crmPage("ConsultantFollowUpsPage");
const AdminLeadsPage = crmPage("AdminLeadsPage");
const AdminFollowUpsPage = crmPage("AdminFollowUpsPage");
const AdminConsultantLeadsPage = crmPage("AdminConsultantLeadsPage");
const ConsultantSalesPage = crmPage("ConsultantSalesPage");
const ConsultantDiscountsPage = crmPage("ConsultantDiscountsPage");
const ConsultantAssignmentsPage = crmPage("ConsultantAssignmentsPage");
const ConsultantCertificatesPage = crmPage("ConsultantCertificatesPage");
const AdminSalesPage = crmPage("AdminSalesPage");
const AdminCrmDiscountsPage = crmPage("AdminCrmDiscountsPage");
const SalesDashboardPage = lazy(() => import("@/components/crm/SalesDashboard"));
const ContactPage = lazy(() => import("@/pages/admin/ContactPage"));
const TestsPage = lazy(() => import("@/pages/admin/TestsPage"));
const QuestionsPage = lazy(() => import("@/pages/admin/QuestionsPage"));

// ── Layout shells ────────────────────────────────────────
/** Public marketing pages: navbar + footer. Never requires login. */
function PublicShell() {
    return (
        <>
            <NavBarIndex />
            <Outlet />
            <Footer />
        </>
    );
}

/** Auth, student and checkout pages: footer only (own headers). */
function FooterShell() {
    return (
        <>
            <Outlet />
            <Footer />
        </>
    );
}

function PageLoader() {
    return (
        <div className="min-h-[60vh] flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
    );
}

function NotFound() {
    return (
        <div className="min-h-[70vh] flex items-center justify-center">
            <div className="text-center">
                <p className="text-display font-extrabold text-primary">404</p>
                <p className="text-body text-text-secondary mt-2">Page not found</p>
                <Link to={ROUTES.HOME} className="inline-block mt-4 text-ui font-semibold text-primary">
                    ← Back to home
                </Link>
            </div>
        </div>
    );
}

// Learner pages: students, and admins trying the site as a learner
const studentOnly = (element) => <ProtectedRoute allowedRoles={LEARNER_ROLES}>{element}</ProtectedRoute>;

/** Checkout: open to guests (guest checkout); signed-in staff who can't buy are turned away as before. */
function CheckoutGate({ children }) {
    const { isLoggedIn, isInitializing } = useSelector((state) => state.auth);
    if (isInitializing) return null;
    return isLoggedIn ? <ProtectedRoute allowedRoles={LEARNER_ROLES}>{children}</ProtectedRoute> : children;
}

/**
 * Browser tab title while moving around the app. The first page load keeps the
 * page's own title from the server (what Google and AI crawlers read); later
 * in-app navigation shows "CERTEZY". Pages can still set a more specific title.
 */
function useTabTitle() {
    const { pathname } = useLocation();
    const first = useRef(true);
    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        document.title = "CERTEZY";
    }, [pathname]);

    // Safety net: a menu or dialog closed by navigation must never leave the
    // page unclickable
    useEffect(() => {
        if (document.body.style.pointerEvents === "none") document.body.style.pointerEvents = "";
    }, [pathname]);
}

export default function AppRoutes() {
    useTabTitle();
    return (
        <Suspense fallback={<PageLoader />}>
            <Routes>
                {/* ── PUBLIC (no login required) ── */}
                <Route element={<PublicShell />}>
                    <Route path={ROUTES.HOME} element={<Home />} />
                    <Route path={ROUTES.COURSES} element={<CoursesPage />} />
                    <Route path="/courses/:slug" element={<CourseDetailPage />} />
                    <Route path="/verify" element={<VerifyCertificatePage />} />
                    <Route path="/offer/:token" element={<OfferPage />} />
                    <Route path="/verify/:certificateNo" element={<VerifyCertificatePage />} />
                    <Route path={ROUTES.CONTACT} element={<ContactPagePublic />} />
                    <Route path={ROUTES.PRIVACY} element={<PrivacyPolicyPage />} />
                    <Route path={ROUTES.TERMS} element={<TermsOfServicePage />} />
                    <Route path={ROUTES.COMPLAINTS} element={<ComplaintsPolicyPage />} />
                    {/* Short / legacy URLs */}
                    <Route path="/privacy" element={<Navigate to={ROUTES.PRIVACY} replace />} />
                    <Route path="/terms" element={<Navigate to={ROUTES.TERMS} replace />} />
                    <Route path="/contact" element={<Navigate to={ROUTES.CONTACT} replace />} />
                    <Route path={ROUTES.ABOUT} element={<About />} />
                    <Route path={ROUTES.PMI_ATP} element={<PmiAtpPage />} />
                    <Route path="/pmp" element={<Navigate to={ROUTES.PMI_ATP} replace />} />
                    <Route path="/live-batches" element={<Navigate to={`${ROUTES.PMI_ATP}#live-batches`} replace />} />
                    <Route path="*" element={<NotFound />} />
                </Route>

                <Route element={<FooterShell />}>
                    {/* ── AUTH ── */}
                    <Route path={ROUTES.LOGIN} element={<LoginPage />} />
                    <Route path={ROUTES.REGISTER} element={<RegisterPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    <Route path={ROUTES.OAUTH_CALLBACK} element={<OAuthCallback />} />
                    <Route
                        path="/change-password"
                        element={
                            <ProtectedRoute skipFirstLoginCheck>
                                <ChangePasswordPage />
                            </ProtectedRoute>
                        }
                    />

                    {/* ── STUDENT (sidebar layout) ── */}
                    <Route path="/student" element={studentOnly(<StudentLayout />)}>
                        <Route index element={<Navigate to="dashboard" replace />} />
                        <Route path="dashboard" element={<DashboardPage />} />
                        <Route path="my-courses" element={<MyCoursesPage />} />
                        <Route path="certificates" element={<CertificatesPage />} />
                        <Route path="payments" element={<PaymentHistoryPage />} />
                        <Route path="profile" element={<ProfilePage />} />
                    </Route>

                    {/* ── CHECKOUT ── */}
                    <Route path={ROUTES.CHECKOUT} element={<CheckoutGate><CheckoutPage /></CheckoutGate>} />
                    <Route path={ROUTES.CHECKOUT_DONE} element={<CheckoutDonePage />} />
                    {/* PayPal return_url / cancel_url (checkout popup or mobile tab) */}
                    <Route path="/payment/paypal/:outcome" element={<PaypalReturnPage />} />
                </Route>

                {/* ── COURSE PLAYER (full screen, no sidebar/footer) ── */}
                <Route path="/student/course/:courseId/learn" element={studentOnly(<CoursePlayerPage />)} />
                {/* Exams: full screen like the real test, no sidebar */}
                <Route
                    path="/student/course/:courseId/exam/:testId"
                    element={studentOnly(<ExamInterface />)}
                />

                {/* ── CONSULTANT: sales workspace (2.0 phase 3) ── */}
                <Route
                    path={ROUTES.CONSULTANT_HOME}
                    element={
                        <ProtectedRoute allowedRoles={CRM_WORKSPACE_ROLES}>
                            <ConsultantLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route index element={<ConsultantOverviewPage />} />
                    <Route path="leads" element={<ConsultantLeadsPage />} />
                    <Route path="follow-ups" element={<ConsultantFollowUpsPage />} />
                    <Route path="sales" element={<ConsultantSalesPage />} />
                    <Route path="dashboard" element={<SalesDashboardPage />} />
                    <Route path="discount-links" element={<ConsultantDiscountsPage />} />
                    <Route path="course-assignments" element={<ConsultantAssignmentsPage />} />
                    <Route path="certificates" element={<ConsultantCertificatesPage />} />
                    <Route path="chat" element={<TeamChat base="/consultant/chat" />} />
                    <Route path="chat/:roomId" element={<TeamChat base="/consultant/chat" />} />
                </Route>

                {/* ── ADMIN ── */}
                <Route
                    path="/admin"
                    element={
                        <ProtectedRoute allowedRoles={ADMIN_ROLES}>
                            <AdminLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<AdminDashboard />} />
                    <Route
                        path="no-access"
                        element={
                            <div className="mx-auto max-w-md py-20 text-center">
                                <h1 className="text-h3 font-extrabold text-slate-900">No pages yet</h1>
                                <p className="mt-2 text-ui text-slate-500">Your account doesn't have any admin pages turned on. Ask an Admin to give you access in Team → Permissions.</p>
                            </div>
                        }
                    />
                    <Route path="users" element={<UsersPage />} />
                    <Route path="assign-courses" element={<AssignCoursesPage />} />
                    <Route
                        path="live-batches"
                        element={
                            <ProtectedRoute allowedRoles={TEAM_MANAGER_ROLES} perm="can_manage_batches">
                                <LiveBatchesPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route path="courses" element={<AdminCoursesPage />} />
                    <Route path="import" element={<BulkImportPage />} />
                    <Route path="courses/:courseId/curriculum" element={<CurriculumPage />} />
                    <Route path="courses/:courseId/tests" element={<TestsPage />} />
                    <Route path="tests/:testId/questions" element={<QuestionsPage />} />
                    <Route path="categories" element={<CategoriesPage />} />
                    <Route path="reviews" element={<ReviewsManagementPage />} />
                    <Route path="payments" element={<PaymentsPage />} />
                    <Route path="enrollments" element={<EnrollmentsPage />} />
                    <Route path="discounts" element={<DiscountsPage />} />
                    <Route path="certificates" element={<AdminCertificatesPage />} />
                    <Route
                        path="leads"
                        element={
                            <ProtectedRoute allowedRoles={TEAM_MANAGER_ROLES} perm="can_access_crm">
                                <AdminLeadsPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="by-consultant"
                        element={
                            <ProtectedRoute allowedRoles={TEAM_MANAGER_ROLES} perm={["can_access_crm", "can_view_consultant_progress"]}>
                                <AdminConsultantLeadsPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="follow-ups"
                        element={
                            <ProtectedRoute allowedRoles={TEAM_MANAGER_ROLES} perm="can_access_crm">
                                <AdminFollowUpsPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="sales"
                        element={
                            <ProtectedRoute allowedRoles={TEAM_MANAGER_ROLES} perm={["can_access_crm", "can_view_sales"]}>
                                <AdminSalesPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="sales-dashboard"
                        element={
                            <ProtectedRoute allowedRoles={TEAM_MANAGER_ROLES} perm={["can_access_crm", "can_view_sales"]}>
                                <SalesDashboardPage isAdmin />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="crm-discount-links"
                        element={
                            <ProtectedRoute allowedRoles={TEAM_MANAGER_ROLES} perm="can_access_crm">
                                <AdminCrmDiscountsPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="integrations"
                        element={
                            <ProtectedRoute allowedRoles={TEAM_MANAGER_ROLES}>
                                <IntegrationsPage />
                            </ProtectedRoute>
                        }
                    />
                    {/* Facebook / LinkedIn send the Super Admin back here after "Connect" */}
                    <Route
                        path="integrations/connect/:source"
                        element={
                            <ProtectedRoute allowedRoles={TEAM_MANAGER_ROLES}>
                                <IntegrationsPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="backups"
                        element={
                            <ProtectedRoute allowedRoles={["super_admin"]}>
                                <BackupsPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="call-recordings"
                        element={
                            <ProtectedRoute allowedRoles={["super_admin"]}>
                                <CallRecordingsPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="crm-reports"
                        element={
                            <ProtectedRoute allowedRoles={TEAM_MANAGER_ROLES} perm="can_view_crm_reports">
                                <CrmReportsPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="distribution"
                        element={
                            <ProtectedRoute allowedRoles={TEAM_MANAGER_ROLES} perm={["can_access_crm", "can_assign_leads"]}>
                                <DistributionPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="team"
                        element={
                            <ProtectedRoute allowedRoles={TEAM_MANAGER_ROLES} perm="can_manage_team">
                                <TeamPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route path="contact" element={<ContactPage />} />
                    <Route path="chat" element={<TeamChat base="/admin/chat" />} />
                    <Route path="chat/:roomId" element={<TeamChat base="/admin/chat" />} />
                </Route>
            </Routes>
        </Suspense>
    );
}
